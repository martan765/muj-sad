import type { DenMinuly, DenPredpovedi, HodinaPocasi } from '../models/pocasi';
import type { DruhStromu, Strom } from '../models/strom';

import { pridatDny } from './datum';
import {
  druhySadu,
  hodinNaInfekci,
  jeInfekce,
  kvete,
  pocetMladychStromu,
  srazkyZaTyden,
  varovaniMrazu,
  varovaniStrupovitosti,
  varovaniSucha,
  vlhkaObdobi,
  vyjmenovat,
} from './rady-pocasi';

function strom(druh: DruhStromu, datumVysadby = '2015-04-01'): Strom {
  return { id: druh, sadId: 's', druh, odruda: '', datumVysadby, createdAt: '' };
}

function den(datum: string, min: number, srazky = 0): DenPredpovedi {
  return { datum, min, max: min + 10, srazky, pravdepodobnostSrazek: null, popis: '', ikona: '' };
}

// hodiny od daného času, každá se stejným počasím
function hodiny(od: string, pocet: number, pocasi: Partial<HodinaPocasi>): HodinaPocasi[] {
  const [datum, hodina] = od.split('T');
  return Array.from({ length: pocet }, (_, i) => {
    const h = Number(hodina.slice(0, 2)) + i;
    const cas = `${pridatDny(datum, Math.floor(h / 24))}T${String(h % 24).padStart(2, '0')}:00`;
    return { cas, teplota: 12, vlhkost: 60, srazky: 0, ...pocasi };
  });
}

const MOKRO = { vlhkost: 95, srazky: 0.5 };
const SUCHO = { vlhkost: 60, srazky: 0 };

describe('mráz v květu', () => {
  // čtvrtek 16. 4. 2026 - kvetou meruňky i broskve, jabloně až za pár dní
  const DNES = '2026-04-16';

  it('kvetení podle druhu', () => {
    expect(kvete('Meruňka', '2026-04-10')).toBe(true);
    expect(kvete('Jabloň', '2026-04-10')).toBe(false);
    expect(kvete('Jabloň', '2026-05-01')).toBe(true);
    expect(druhySadu([strom('Jabloň'), strom('Meruňka'), strom('Jabloň')])).toEqual(['Meruňka', 'Jabloň']);
    expect(vyjmenovat(['meruňky', 'broskvoně', 'třešně'])).toBe('meruňky, broskvoně a třešně');
  });

  it('silný mráz v květu je vážné varování a vyjmenuje, co kvete', () => {
    const v = varovaniMrazu(
      [den(DNES, 3), den('2026-04-17', -3)],
      [strom('Meruňka'), strom('Broskvoň'), strom('Jabloň')],
      DNES,
    );

    expect(v).toMatchObject({ druh: 'mraz', vysoke: true, titulek: 'Mráz −3 °C zítra - hrozí poškození květů' });
    expect(v?.detail).toContain('V květu jsou meruňky a broskvoně.');
  });

  it('+1 °C ve 2 m je riziko přízemního mrazíku, ale jen jako upozornění', () => {
    const v = varovaniMrazu([den(DNES, 1)], [strom('Meruňka')], DNES);

    expect(v).toMatchObject({ vysoke: false, titulek: 'Přízemní mrazík dnes' });
  });

  it('mráz, když v sadu nic nekvete, nevaruje', () => {
    // v sadu jen jabloně a ty v půlce dubna ještě nekvetou
    expect(varovaniMrazu([den(DNES, -3)], [strom('Jabloň')], DNES)).toBeNull();
    // ani zimní mrazy
    expect(varovaniMrazu([den('2026-12-01', -8)], [strom('Meruňka')], '2026-12-01')).toBeNull();
  });

  it('prázdný sad hlídá celé jaro', () => {
    expect(varovaniMrazu([den(DNES, -1)], [], DNES)?.titulek).toBe('Mrazík −1 °C dnes v době květu');
  });

  it('v zimě upozorní jen na opravdu silný mráz', () => {
    const v = varovaniMrazu([den('2026-01-10', -22)], [strom('Broskvoň')], '2026-01-10');

    expect(v).toMatchObject({ vysoke: true, titulek: 'Silný mráz −22 °C dnes' });
  });
});

describe('strupovitost', () => {
  // úterý 12. 5. 2026, 12:00
  const TED = new Date(2026, 4, 12, 12, 0);
  const JABLON = [strom('Jabloň')];

  it('Millsova tabulka', () => {
    expect(hodinNaInfekci(12)).toBe(9);
    expect(hodinNaInfekci(5.4)).toBe(21);
    expect(hodinNaInfekci(0)).toBeNull();
    expect(hodinNaInfekci(30)).toBeNull();
  });

  it('spojí mokré hodiny, krátké oschnutí nevadí, dlouhé období ukončí', () => {
    const obdobi = vlhkaObdobi([
      ...hodiny('2026-05-10T00:00', 5, MOKRO),
      ...hodiny('2026-05-10T05:00', 3, SUCHO),
      ...hodiny('2026-05-10T08:00', 4, { vlhkost: 92, srazky: 0, teplota: 8 }),
      ...hodiny('2026-05-10T12:00', 6, SUCHO),
      ...hodiny('2026-05-10T18:00', 2, MOKRO),
    ]);

    expect(obdobi).toHaveLength(2);
    expect(obdobi[0]).toEqual({ od: '2026-05-10T00:00', do: '2026-05-10T11:00', hodin: 9, teplota: 10.2, dest: true });
    expect(obdobi[1].hodin).toBe(2);
  });

  it('bez deště (jen rosa) to infekce není', () => {
    const [rosa] = vlhkaObdobi(hodiny('2026-05-10T00:00', 20, { vlhkost: 98, srazky: 0 }));

    expect(rosa.dest).toBe(false);
    expect(jeInfekce(rosa)).toBe(false);
  });

  it('po proběhlé infekci poradí kurativní postřik s termínem', () => {
    // pondělí 11. 5. od 6:00 12 h deště při 12 °C (stačí 9 h)
    const v = varovaniStrupovitosti(
      [
        ...hodiny('2026-05-11T00:00', 6, SUCHO),
        ...hodiny('2026-05-11T06:00', 12, MOKRO),
        ...hodiny('2026-05-11T18:00', 18, SUCHO),
      ],
      JABLON,
      TED,
    );

    expect(v).toMatchObject({ druh: 'strupovitost', vysoke: true, titulek: 'Podmínky pro strupovitost včera' });
    expect(v?.detail).toContain('12 h mokra při 12 °C');
    expect(v?.detail).toContain('nejpozději ve čtvrtek do 6 h');
  });

  it('když se po infekci stříkalo, nevaruje', () => {
    const data = [...hodiny('2026-05-11T06:00', 12, MOKRO), ...hodiny('2026-05-11T18:00', 18, SUCHO)];

    expect(varovaniStrupovitosti(data, JABLON, TED, '2026-05-11')).toBeNull();
    expect(varovaniStrupovitosti(data, JABLON, TED, '2026-05-05')).not.toBeNull();
  });

  it('předpověď deště upozorní na ochranný postřik', () => {
    const v = varovaniStrupovitosti(
      [...hodiny('2026-05-12T00:00', 30, SUCHO), ...hodiny('2026-05-13T06:00', 10, MOKRO)],
      JABLON,
      TED,
      '2026-05-10',
    );

    expect(v).toMatchObject({ vysoke: false, titulek: 'Hrozí strupovitost zítra' });
    expect(v?.detail).toContain('Naposledy stříkáno předevčírem.');
  });

  it('krátký déšť nebo zima infekci nedělá', () => {
    const kratky = [...hodiny('2026-05-13T06:00', 5, MOKRO)];
    const zima = [...hodiny('2026-05-13T06:00', 15, { ...MOKRO, teplota: 5 })];

    expect(varovaniStrupovitosti(kratky, JABLON, TED)).toBeNull();
    // při 5 °C je potřeba 21 h
    expect(varovaniStrupovitosti(zima, JABLON, TED)).toBeNull();
  });

  it('jen u jabloní a hrušní a jen na jaře', () => {
    const dest = hodiny('2026-05-13T06:00', 12, MOKRO);

    expect(varovaniStrupovitosti(dest, [strom('Švestka')], TED)).toBeNull();
    expect(varovaniStrupovitosti(dest, [strom('Hrušeň')], TED)).not.toBeNull();
    expect(varovaniStrupovitosti(hodiny('2026-08-13T06:00', 12, MOKRO), JABLON, new Date(2026, 7, 12))).toBeNull();
  });
});

describe('srážky a sucho', () => {
  const DNES = '2026-07-15';
  const minule = (srazky: number, vypar: number | null): DenMinuly[] =>
    Array.from({ length: 7 }, (_, i) => ({ datum: pridatDny(DNES, i - 7), srazky, vypar }));
  const suchyTyden = Array.from({ length: 7 }, (_, i) => den(pridatDny(DNES, i), 15));

  it('sečte srážky a výpar za týden i výhled', () => {
    expect(srazkyZaTyden(minule(1.5, 4), [den(DNES, 15, 2.5), den('2026-07-16', 15, 3)])).toEqual({
      naprselo: 10.5,
      vypar: 28,
      vyhled: 5.5,
    });
    expect(srazkyZaTyden(minule(1, null), []).vypar).toBeNull();
  });

  it('v létě při velkém deficitu poradí zalít mladé stromy', () => {
    const stromy = [strom('Jabloň', '2025-04-01'), strom('Jabloň', '2010-04-01')];
    const v = varovaniSucha(srazkyZaTyden(minule(0, 5), suchyTyden), suchyTyden, stromy, DNES);

    expect(v).toMatchObject({ druh: 'sucho', vysoke: true });
    expect(v?.detail).toContain('Za týden napršelo 0 mm, odpařilo se asi 35 mm');
    expect(v?.detail).toContain('mladé stromy (1)');
  });

  it('když brzy zaprší nebo je výpar malý, nebo je zima, nic neradí', () => {
    const destivo = [den(DNES, 15, 8), ...suchyTyden.slice(1)];

    expect(varovaniSucha(srazkyZaTyden(minule(0, 5), destivo), destivo, [], DNES)).toBeNull();
    expect(varovaniSucha(srazkyZaTyden(minule(1, 2), suchyTyden), suchyTyden, [], DNES)).toBeNull();
    expect(varovaniSucha(srazkyZaTyden(minule(0, 5), suchyTyden), suchyTyden, [], '2026-11-15')).toBeNull();
  });

  it('mladé stromy jsou vysazené v posledních 3 letech', () => {
    expect(pocetMladychStromu([strom('Jabloň', '2023-07-16'), strom('Jabloň', '2023-07-15')], DNES)).toBe(1);
  });
});
