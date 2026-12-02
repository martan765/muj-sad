import type { Ukol } from '../models/ukol';

import { konecTydne, pocetPoTerminu, popisTerminu, rozdelitPodleTerminu, skupinaTerminu } from './terminy';

// středa 2. 12. 2026 - týden končí v neděli 6. 12.
const DNES = '2026-12-02';

function ukol(id: string, termin: string, hotovo = false): Ukol {
  return { id, sadId: 's', typ: 'Řez', nazev: id, termin, hotovo, createdAt: '2026-11-01' };
}

describe('terminy', () => {
  it('konec týdne je neděle, v neděli je to ten samý den', () => {
    expect(konecTydne(DNES)).toBe('2026-12-06');
    expect(konecTydne('2026-11-30')).toBe('2026-12-06');
    expect(konecTydne('2026-12-06')).toBe('2026-12-06');
  });

  it.each([
    ['2026-11-28', 'poTerminu'],
    ['2026-12-01', 'poTerminu'],
    ['2026-12-02', 'dnes'],
    ['2026-12-03', 'tentoTyden'],
    ['2026-12-06', 'tentoTyden'],
    ['2026-12-07', 'pozdeji'],
  ])('termín %s patří do skupiny %s', (termin, skupina) => {
    expect(skupinaTerminu(termin, DNES)).toBe(skupina);
  });

  it('rozdělí nehotové úkoly, seřadí je podle termínu a vynechá prázdné skupiny', () => {
    const skupiny = rozdelitPodleTerminu(
      [
        ukol('pozdeji', '2027-01-10'),
        ukol('vcera', '2026-12-01'),
        ukol('davno', '2026-10-01'),
        ukol('hotovy', '2026-12-02', true),
        ukol('patek', '2026-12-04'),
      ],
      DNES,
    );

    expect(skupiny.map((s) => [s.nazev, s.ukoly.map((u) => u.id)])).toEqual([
      ['Po termínu', ['davno', 'vcera']],
      ['Tento týden', ['patek']],
      ['Později', ['pozdeji']],
    ]);
  });

  it('počítá jen nehotové úkoly po termínu', () => {
    expect(pocetPoTerminu([ukol('a', '2026-12-01'), ukol('b', '2026-12-01', true), ukol('c', DNES)], DNES)).toBe(1);
  });

  it.each([
    ['2026-12-02', 'dnes'],
    ['2026-12-03', 'zítra'],
    ['2026-12-01', 'včera'],
    ['2026-12-24', '24. 12.'],
    ['2027-01-05', '5. 1. 2027'],
  ])('popis termínu %s = %s', (termin, popis) => {
    expect(popisTerminu(termin, DNES)).toBe(popis);
  });
});
