import { stejnyNazev } from './limity';

describe('stejnyNazev', () => {
  it('nehledí na velikost písmen a mezery na kraji', () => {
    expect(stejnyNazev('Sad za domem', 'sad ZA domem ')).toBe(true);
    expect(stejnyNazev('  Můj sad', 'můj sad')).toBe(true);
  });

  it('jiná slova nebo diakritika jsou jiný název', () => {
    expect(stejnyNazev('Sad za domem', 'Sad u chaty')).toBe(false);
    expect(stejnyNazev('Hruška', 'Hruska')).toBe(false);
  });
});
