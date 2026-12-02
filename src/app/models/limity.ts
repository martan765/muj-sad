// Nejdelší povolené texty ve formulářích (počet znaků).
// Delší text do pole nejde napsat, u delších polí je i počítadlo znaků.
export const LIMITY = {
  nazevSadu: 40,
  nazevUkolu: 60,
  odruda: 40,
  podnoz: 30,
  poznamka: 300,
} as const;

// úkol dál než 5 let dopředu je skoro jistě překlep v roce
export const TERMIN_MAX_LET = 5;

// „Sad za domem“ a „sad Za Domem “ jsou pro uživatele stejný název
export function stejnyNazev(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('cs') === b.trim().toLocaleLowerCase('cs');
}
