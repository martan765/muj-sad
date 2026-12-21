import type { Strom } from '../models/strom';

import { dalsiCislo, ocislovat, popisStromu, popisyStromu, seznamStromu, titulekStromu } from './popis-stromu';

function strom(id: string, data: Partial<Strom> = {}): Strom {
  return {
    id,
    sadId: 'sad',
    druh: 'Švestka',
    odruda: 'Durancie',
    datumVysadby: '2020-04-01',
    createdAt: id,
    ...data,
  };
}

describe('čísla a názvy stromů', () => {
  it('další číslo navazuje na nejvyšší v sadu, mezery po smazaných nevyplňuje', () => {
    const stromy = [strom('a', { cislo: 1 }), strom('b', { cislo: 4 }), strom('c', { cislo: 9, sadId: 'chata' })];

    expect(dalsiCislo(stromy, 'sad')).toBe(5);
    expect(dalsiCislo(stromy, 'chata')).toBe(10);
    expect(dalsiCislo(stromy, 'novy')).toBe(1);
  });

  it('stromy bez čísla očísluje podle pořadí přidání, v každém sadu zvlášť', () => {
    const vysledek = ocislovat([
      strom('2026-03', { createdAt: '2026-03' }),
      strom('2026-01', { createdAt: '2026-01' }),
      strom('ma-cislo', { cislo: 1 }),
      strom('chata', { sadId: 'chata', createdAt: '2026-02' }),
    ]);

    expect(vysledek.map((s) => [s.id, s.cislo])).toEqual([
      ['2026-01', 2],
      ['chata', 1],
      ['2026-03', 3],
    ]);
  });

  it('jedinečný nepojmenovaný strom nechá bez čísla, stejné odrůdy rozliší číslem', () => {
    const popisy = popisyStromu([
      strom('a', { cislo: 1 }),
      strom('b', { cislo: 2 }),
      strom('golden', { druh: 'Jabloň', odruda: 'Golden', cislo: 3 }),
    ]);

    expect(popisy.get('a')).toBe('Švestka Durancie č. 1');
    expect(popisy.get('b')).toBe('Švestka Durancie č. 2');
    expect(popisy.get('golden')).toBe('Jabloň Golden');
  });

  it('vlastní název má přednost a číslo nepotřebuje', () => {
    const popisy = popisyStromu([strom('a', { cislo: 1, nazev: 'U branky' }), strom('b', { cislo: 2 })]);

    expect(popisy.get('a')).toBe('U branky · Švestka Durancie');
    // zbyl jediný nepojmenovaný, takže stačí odrůda
    expect(popisy.get('b')).toBe('Švestka Durancie');
  });

  it('dva stromy se stejným vlastním názvem rozliší číslem', () => {
    const popisy = popisyStromu([
      strom('a', { cislo: 1, nazev: 'U plotu' }),
      strom('b', { cislo: 2, nazev: 'U plotu' }),
    ]);

    expect(popisy.get('a')).toBe('U plotu · Švestka Durancie č. 1');
  });

  it('stejnou odrůdu v jiném sadu nerozlišuje', () => {
    const popisy = popisyStromu([strom('a', { cislo: 1 }), strom('b', { cislo: 1, sadId: 'chata' })]);

    expect(popisy.get('a')).toBe('Švestka Durancie');
  });

  it('titulek a plný popis', () => {
    expect(titulekStromu(strom('a', { nazev: 'U branky' }))).toBe('U branky');
    expect(titulekStromu(strom('a', { nazev: '  ' }))).toBe('Durancie');
    expect(popisStromu(strom('a', { nazev: 'U branky' }))).toBe('U branky (Švestka Durancie)');
    expect(popisStromu(strom('a', { cislo: 3 }))).toBe('Švestka Durancie č. 3');
    expect(popisStromu(strom('a'))).toBe('Švestka Durancie');
  });

  it('seřadí podle druhu, odrůdy a čísla', () => {
    const seznam = seznamStromu([
      strom('tri', { cislo: 3 }),
      strom('spartan', { druh: 'Jabloň', odruda: 'Spartan', cislo: 5 }),
      strom('jedna', { cislo: 1 }),
      strom('golden', { druh: 'Jabloň', odruda: 'Golden', cislo: 4 }),
    ]);

    expect(seznam.map((p) => p.strom.id)).toEqual(['golden', 'spartan', 'jedna', 'tri']);
  });
});
