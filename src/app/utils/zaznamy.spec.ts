import type { Strom } from '../models/strom';
import type { Zaznam } from '../models/zaznam';

import {
  aktivniLhuty,
  denikStromu,
  hlavniJednotka,
  lhutaStromu,
  nejvicSklizne,
  podleMesicu,
  popisMnozstvi,
  popisSouctu,
  posledniJednotka,
  pouzitePripravky,
  seraditZaznamy,
  shrnutiZaznamu,
  sklizenPodleRoku,
  sklizetOd,
  soucetSklizne,
} from './zaznamy';

function zaznam(id: string, data: Partial<Zaznam> = {}): Zaznam {
  return { id, sadId: 'sad', typ: 'Řez', datum: '2026-07-01', createdAt: id, ...data };
}

function sklizen(id: string, mnozstvi: number, data: Partial<Zaznam> = {}): Zaznam {
  return zaznam(id, { typ: 'Sklizeň', mnozstvi, jednotka: 'kg', ...data });
}

const STROM: Strom = {
  id: 'jablon',
  sadId: 'sad',
  druh: 'Jabloň',
  odruda: 'Idared',
  datumVysadby: '2020-04-01',
  createdAt: '',
};

describe('záznamy deníku', () => {
  it('popíše množství se správným tvarem', () => {
    expect(popisMnozstvi(12.5, 'kg')).toBe('12,5 kg');
    expect(popisMnozstvi(40, 'ks')).toBe('40 ks');
    expect(popisMnozstvi(1, 'bedny')).toBe('1 bedna');
    expect(popisMnozstvi(3, 'bedny')).toBe('3 bedny');
    expect(popisMnozstvi(5, 'bedny')).toBe('5 beden');
    expect(popisMnozstvi(1.5, 'bedny')).toBe('1,5 bedny');
    expect(popisMnozstvi(1, 'kýble')).toBe('1 kýbl');
    expect(popisMnozstvi(2, 'kýble')).toBe('2 kýble');
    expect(popisMnozstvi(7, 'kýble')).toBe('7 kýblů');
    expect(popisMnozstvi(2.5, 'kýble')).toBe('2,5 kýblu');
  });

  it('shrne záznam do jednoho řádku', () => {
    expect(shrnutiZaznamu(sklizen('a', 12))).toBe('Sklizeň · 12 kg');
    expect(shrnutiZaznamu(zaznam('b', { typ: 'Postřik', pripravek: 'Kuprikol' }))).toBe('Postřik · Kuprikol');
    expect(shrnutiZaznamu(zaznam('c', { typ: 'Sklizeň' }))).toBe('Sklizeň');
    expect(shrnutiZaznamu(zaznam('d'))).toBe('Řez');
  });

  it('seřadí od nejnovějšího, ve stejný den naposledy zapsaný první', () => {
    const serazene = seraditZaznamy([
      zaznam('1', { datum: '2026-07-01' }),
      zaznam('2', { datum: '2026-08-01' }),
      zaznam('3', { datum: '2026-07-01' }),
    ]);
    expect(serazene.map((z) => z.id)).toEqual(['2', '3', '1']);
  });

  it('sečte sklizeň zvlášť po jednotkách a přeskočí záznamy bez množství', () => {
    const soucty = soucetSklizne([
      sklizen('a', 10.25),
      sklizen('b', 4.5),
      sklizen('c', 3, { jednotka: 'bedny' }),
      zaznam('d', { typ: 'Sklizeň' }),
      zaznam('e', { typ: 'Postřik' }),
    ]);
    expect(soucty).toEqual([
      { jednotka: 'kg', mnozstvi: 14.75 },
      { jednotka: 'bedny', mnozstvi: 3 },
    ]);
    expect(popisSouctu(soucty)).toBe('14,75 kg · 3 bedny');
  });

  it('starší sklizeň bez jednotky bere jako kila', () => {
    expect(soucetSklizne([zaznam('a', { typ: 'Sklizeň', mnozstvi: 2 })])).toEqual([{ jednotka: 'kg', mnozstvi: 2 }]);
  });

  it('rozdělí sklizeň po letech, nejnovější první', () => {
    const roky = sklizenPodleRoku(
      [
        sklizen('a', 10, { datum: '2024-09-01' }),
        sklizen('b', 20, { datum: '2026-09-01' }),
        sklizen('c', 5, { datum: '2026-10-01' }),
        sklizen('d', 1, { datum: '2023-09-01' }),
      ],
      2,
    );
    expect(roky).toEqual([
      { rok: 2026, soucty: [{ jednotka: 'kg', mnozstvi: 25 }] },
      { rok: 2024, soucty: [{ jednotka: 'kg', mnozstvi: 10 }] },
    ]);
  });

  it('najde nejčastější a naposledy použitou jednotku', () => {
    const zaznamy = [
      sklizen('a', 1, { jednotka: 'bedny', datum: '2026-07-01' }),
      sklizen('b', 1, { jednotka: 'bedny', datum: '2026-07-02' }),
      sklizen('c', 1, { jednotka: 'kýble', datum: '2026-07-03' }),
    ];
    expect(hlavniJednotka(zaznamy)).toBe('bedny');
    expect(posledniJednotka(zaznamy)).toBe('kýble');
    expect(hlavniJednotka([])).toBeNull();
    expect(posledniJednotka([])).toBe('kg');
  });

  it('seřadí stromy podle sklizně v roce a jednotce', () => {
    const vysledek = nejvicSklizne(
      [
        sklizen('a', 10, { stromId: 'x' }),
        sklizen('b', 15, { stromId: 'y' }),
        sklizen('c', 8, { stromId: 'x' }),
        sklizen('d', 99, { stromId: 'z', datum: '2025-07-01' }),
        sklizen('e', 99, { stromId: 'z', jednotka: 'bedny' }),
        sklizen('f', 99),
      ],
      2026,
      'kg',
    );
    expect(vysledek).toEqual([
      { stromId: 'x', mnozstvi: 18 },
      { stromId: 'y', mnozstvi: 15 },
    ]);
  });

  it('spočítá konec ochranné lhůty', () => {
    expect(sklizetOd(zaznam('a', { typ: 'Postřik', datum: '2026-07-01', ochrannaLhuta: 7 }))).toBe('2026-07-08');
    expect(sklizetOd(zaznam('b', { typ: 'Postřik' }))).toBeNull();
    expect(sklizetOd(zaznam('c', { typ: 'Hnojení', ochrannaLhuta: 7 }))).toBeNull();
  });

  it('lhůta platí do dne před koncem, nejdelší první', () => {
    const zaznamy = [
      zaznam('kratka', { typ: 'Postřik', datum: '2026-07-01', ochrannaLhuta: 7 }),
      zaznam('dlouha', { typ: 'Postřik', datum: '2026-07-01', ochrannaLhuta: 21 }),
    ];
    expect(aktivniLhuty(zaznamy, '2026-07-07').map((l) => l.zaznam.id)).toEqual(['dlouha', 'kratka']);
    // 8. 7. už se po krátké lhůtě sklízet smí
    expect(aktivniLhuty(zaznamy, '2026-07-08').map((l) => l.zaznam.id)).toEqual(['dlouha']);
    expect(aktivniLhuty(zaznamy, '2026-07-22')).toEqual([]);
  });

  it('strom hlídá svoje postřiky i postřiky celého sadu, ne cizích stromů', () => {
    const zaznamy = [
      zaznam('jiny-strom', { typ: 'Postřik', stromId: 'hrusen', ochrannaLhuta: 30 }),
      zaznam('jiny-sad', { typ: 'Postřik', sadId: 'chata', ochrannaLhuta: 30 }),
      zaznam('cely-sad', { typ: 'Postřik', ochrannaLhuta: 10 }),
    ];
    expect(lhutaStromu(zaznamy, STROM, '2026-07-02')?.zaznam.id).toBe('cely-sad');
    expect(lhutaStromu(zaznamy, STROM, '2026-07-11')).toBeNull();
  });

  it('deník stromu má jeho záznamy a postřiky celého sadu', () => {
    const denik = denikStromu(
      [
        zaznam('vlastni', { stromId: 'jablon', datum: '2026-06-01' }),
        zaznam('postrik-sadu', { typ: 'Postřik', datum: '2026-06-02' }),
        zaznam('zalivka-sadu', { typ: 'Zálivka' }),
        zaznam('cizi', { stromId: 'hrusen' }),
      ],
      STROM,
    );
    expect(denik.map((z) => z.id)).toEqual(['postrik-sadu', 'vlastni']);
  });

  it('nabídne dřív použité přípravky bez duplicit, naposledy použitý první', () => {
    const pripravky = pouzitePripravky([
      zaznam('a', { typ: 'Postřik', pripravek: 'Kuprikol', datum: '2026-05-01' }),
      zaznam('b', { typ: 'Postřik', pripravek: 'Delan', datum: '2026-06-01' }),
      zaznam('c', { typ: 'Postřik', pripravek: 'kuprikol ', datum: '2026-07-01' }),
      zaznam('d', { typ: 'Postřik' }),
    ]);
    expect(pripravky.map((z) => z.id)).toEqual(['c', 'b']);
  });

  it('rozdělí záznamy po měsících', () => {
    const mesice = podleMesicu([
      zaznam('a', { datum: '2026-01-05' }),
      zaznam('b', { datum: '2025-12-24' }),
      zaznam('c', { datum: '2026-01-20' }),
    ]);
    expect(mesice.map((m) => [m.klic, m.nazev, m.zaznamy.map((z) => z.id)])).toEqual([
      ['2026-01', 'Leden 2026', ['c', 'a']],
      ['2025-12', 'Prosinec 2025', ['b']],
    ]);
  });
});
