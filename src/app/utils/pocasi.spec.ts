import type { DenPredpovedi } from '../models/pocasi';

import { kdy, najitMraz, popisPocasi, stupne, zkratkaDne } from './pocasi';

function den(datum: string, min: number): DenPredpovedi {
  return { datum, min, max: min + 6, srazky: 0, pravdepodobnostSrazek: null, popis: '', ikona: '' };
}

// pondělí 30. 11. 2026
const DNES = '2026-11-30';

describe('pocasi – detekce mrazu a popisy', () => {
  it('bez teplot pod nulou žádné varování', () => {
    expect(najitMraz([den('2026-11-30', 0), den('2026-12-01', 3)])).toBeNull();
    expect(najitMraz([])).toBeNull();
  });

  it('najde nejsilnější mráz, při shodě ten dřívější', () => {
    const mraz = najitMraz([den('2026-11-30', 2), den('2026-12-01', -1), den('2026-12-03', -3), den('2026-12-04', -3)]);

    expect(mraz).toEqual({ den: den('2026-12-03', -3), teplota: -3 });
  });

  it.each([
    ['2026-11-30', 'dnes'],
    ['2026-12-01', 'zítra'],
    ['2026-12-02', 've středu'],
    ['2026-12-03', 've čtvrtek'],
    ['2026-12-06', 'v neděli'],
  ])('kdy(%s) = %s', (datum, text) => {
    expect(kdy(datum, DNES)).toBe(text);
  });

  it('zkratky dnů a typografické minus', () => {
    expect(zkratkaDne('2026-11-30', DNES)).toBe('Dnes');
    expect(zkratkaDne('2026-12-03', DNES)).toBe('Čt');
    expect(stupne(-3)).toBe('−3');
    expect(stupne(4)).toBe('4');
  });

  it.each([
    [0, 'Jasno'],
    [3, 'Zataženo'],
    [45, 'Mlha'],
    [63, 'Déšť'],
    [75, 'Sněžení'],
    [96, 'Bouřka s kroupami'],
    [42, 'Neznámé počasí'],
  ])('kód počasí %s = %s', (kod, popis) => {
    expect(popisPocasi(kod).popis).toBe(popis);
  });
});
