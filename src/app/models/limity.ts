// Nejdelší povolené texty ve formulářích (počet znaků).
// Ve formuláři je u pole počítadlo a delší text nejde napsat.
export const LIMITY = {
  nazevSadu: 40,
  poznamka: 300,
} as const;

// „Sad za domem“ a „sad Za Domem “ jsou pro uživatele stejný název
export function stejnyNazev(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('cs') === b.trim().toLocaleLowerCase('cs');
}
