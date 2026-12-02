import type { Strom } from '../models/strom';
import type { Ukol } from '../models/ukol';

import {
  nejblizsiUkoly,
  nejstarsiStrom,
  popisLet,
  poctyPodleDruhu,
  poctyPodleStavu,
  prumerneStari,
  stariVLetech,
  stromyKPozornosti,
  vymera,
} from './statistiky';

function strom(id: string, data: Partial<Strom> = {}): Strom {
  return {
    id,
    sadId: 's',
    druh: 'Jabloň',
    odruda: id,
    datumVysadby: '2020-01-01',
    pozice: { x: 1, y: 1 },
    createdAt: '2026-11-01',
    ...data,
  };
}

describe('statistiky', () => {
  it('výměra sadu v m²', () => {
    expect(vymera({ sirka: 40, vyska: 30 })).toBe(1200);
    expect(vymera({ sirka: 12.5, vyska: 4 })).toBe(50);
  });

  it('počty podle druhu jen pro druhy v sadu, od nejpočetnějšího', () => {
    const grafy = poctyPodleDruhu([
      strom('a', { druh: 'Hrušeň' }),
      strom('b', { druh: 'Švestka' }),
      strom('c', { druh: 'Švestka' }),
      strom('d', { druh: 'Švestka' }),
    ]);

    expect(grafy.map((g) => [g.nazev, g.pocet, g.podil])).toEqual([
      ['Švestka', 3, 0.75],
      ['Hrušeň', 1, 0.25],
    ]);
    expect(grafy[0].barva).toBe('#5e35b1');
  });

  it('počty podle stavu obsahují i nulové stavy, chybějící stav = Zdravý', () => {
    const grafy = poctyPodleStavu([strom('a'), strom('b', { stav: 'Nemocný' })]);

    expect(grafy.map((g) => [g.nazev, g.pocet])).toEqual([
      ['Zdravý', 1],
      ['Vyžaduje péči', 0],
      ['Nemocný', 1],
      ['Uschlý', 0],
    ]);
  });

  it('prázdný sad nedělí nulou', () => {
    expect(poctyPodleStavu([]).every((g) => g.podil === 0)).toBe(true);
    expect(prumerneStari([], '2026-01-01')).toBeNull();
    expect(nejstarsiStrom([])).toBeNull();
  });

  it('k pozornosti: nemocné, pak péče, pak neumístěné', () => {
    const vysledek = stromyKPozornosti([
      strom('zdravy'),
      strom('bez-mista', { pozice: undefined }),
      strom('pece', { stav: 'Vyžaduje péči' }),
      strom('nemocny', { stav: 'Nemocný', pozice: undefined }),
    ]);

    expect(vysledek.map((p) => [p.strom.id, p.duvod])).toEqual([
      ['nemocny', 'Nemocný · není na mapě'],
      ['pece', 'Vyžaduje péči'],
      ['bez-mista', 'Není na mapě'],
    ]);
  });

  it('stáří a průměrné stáří v letech', () => {
    expect(stariVLetech('2020-06-01', '2026-06-01')).toBeCloseTo(6, 1);
    expect(stariVLetech('2027-01-01', '2026-06-01')).toBe(0);

    const prumer = prumerneStari(
      [strom('a', { datumVysadby: '2016-06-01' }), strom('b', { datumVysadby: '2024-06-01' })],
      '2026-06-01',
    );
    expect(prumer).toBeCloseTo(6, 1);
  });

  it('nejstarší strom podle data výsadby', () => {
    const stromy = [strom('mlady', { datumVysadby: '2024-03-01' }), strom('stary', { datumVysadby: '1998-04-15' })];

    expect(nejstarsiStrom(stromy)?.id).toBe('stary');
  });

  it('nejbližší 3 nehotové úkoly podle termínu', () => {
    const ukol = (id: string, termin: string, hotovo = false): Ukol => ({
      id,
      sadId: 's',
      typ: 'Řez',
      nazev: id,
      termin,
      hotovo,
      createdAt: '2026-11-01',
    });

    const vysledek = nejblizsiUkoly([
      ukol('pozdeji', '2027-02-01'),
      ukol('hotovy', '2026-01-01', true),
      ukol('stary', '2026-11-01'),
      ukol('zitra', '2026-12-01'),
      ukol('mesic', '2026-12-30'),
    ]);

    expect(vysledek.map((u) => u.id)).toEqual(['stary', 'zitra', 'mesic']);
  });

  it.each([
    [0.4, 'méně než rok'],
    [1, '1 rok'],
    [3, '3 roky'],
    [4.46, '4,5 roku'],
    [7.02, '7 let'],
  ])('popisLet(%s) = %s', (roky, popis) => {
    expect(popisLet(roky)).toBe(popis);
  });
});
