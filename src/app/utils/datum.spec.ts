import { formatDate, popisStari } from './datum';

describe('datum', () => {
  it('formatDate vrátí YYYY-MM-DD s nulami na začátku', () => {
    expect(formatDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it.each([
    ['2026-11-23', 'méně než rok'],
    ['2025-11-24', 'méně než rok'],
    ['2025-11-23', '1 rok'],
    ['2023-06-01', '3 roky'],
    ['2021-11-23', '5 let'],
  ])('popisStari(%s) = %s', (datum, ocekavano) => {
    expect(popisStari(datum, '2026-11-23')).toBe(ocekavano);
  });
});
