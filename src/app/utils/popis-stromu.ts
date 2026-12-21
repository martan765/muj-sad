import type { Strom } from '../models/strom';
import { DRUHY_STROMU } from '../models/strom';

export interface PolozkaStromu {
  strom: Strom;
  popis: string;
}

// další volné číslo v sadu - čísla smazaných stromů se znovu nepoužijí, ať nesedí se starým štítkem
export function dalsiCislo(stromy: Strom[], sadId: string): number {
  return Math.max(0, ...stromy.filter((s) => s.sadId === sadId).map((s) => s.cislo ?? 0)) + 1;
}

// Stromům bez čísla přidělí čísla v pořadí, v jakém byly přidané. Vrací jen ty, co číslo dostaly.
export function ocislovat(stromy: Strom[]): Strom[] {
  const vysledek: Strom[] = [];
  const dalsi = new Map<string, number>();
  const bezCisla = stromy.filter((s) => s.cislo === undefined).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const strom of bezCisla) {
    const cislo = dalsi.get(strom.sadId) ?? dalsiCislo(stromy, strom.sadId);
    dalsi.set(strom.sadId, cislo + 1);
    vysledek.push({ ...strom, cislo });
  }
  return vysledek;
}

// „Švestka Durancie“
export function druhAOdruda(strom: Strom): string {
  return `${strom.druh} ${strom.odruda}`.trim();
}

// hlavní titulek stromu: vlastní název, jinak odrůda
export function titulekStromu(strom: Strom): string {
  return strom.nazev?.trim() || strom.odruda;
}

// „č. 3“, nebo prázdné u stromu, který číslo (ještě) nemá
export function cisloStromu(strom: Strom): string {
  return strom.cislo ? `č. ${strom.cislo}` : '';
}

// Plný popis do toastů a hlášek: „U branky (Švestka Durancie)“ nebo „Švestka Durancie č. 3“
export function popisStromu(strom: Strom): string {
  const nazev = strom.nazev?.trim();
  if (nazev) return `${nazev} (${druhAOdruda(strom)})`;
  const cislo = cisloStromu(strom);
  return cislo ? `${druhAOdruda(strom)} ${cislo}` : druhAOdruda(strom);
}

// Názvy do výběrů a seznamů. Pojmenovaný strom: „U branky · Švestka Durancie“.
// Nepojmenovaný stačí „Jabloň Golden“, dokud je jediný; víc stejných dostane číslo.
export function popisyStromu(stromy: Strom[]): Map<string, string> {
  const pocty = new Map<string, number>();
  const klic = (s: Strom): string =>
    `${s.sadId}|${(s.nazev?.trim() || druhAOdruda(s)).toLocaleLowerCase('cs')}|${s.nazev?.trim() ? 'n' : ''}`;
  for (const strom of stromy) {
    pocty.set(klic(strom), (pocty.get(klic(strom)) ?? 0) + 1);
  }

  const popisy = new Map<string, string>();
  for (const strom of stromy) {
    const nazev = strom.nazev?.trim();
    const zaklad = nazev ? `${nazev} · ${druhAOdruda(strom)}` : druhAOdruda(strom);
    const cislo = (pocty.get(klic(strom)) ?? 0) > 1 ? cisloStromu(strom) : '';
    popisy.set(strom.id, cislo ? `${zaklad} ${cislo}` : zaklad);
  }
  return popisy;
}

// druh v pořadí jako všude v appce, pak odrůda, pak číslo
function porovnat(a: Strom, b: Strom): number {
  return (
    DRUHY_STROMU.indexOf(a.druh) - DRUHY_STROMU.indexOf(b.druh) ||
    a.odruda.localeCompare(b.odruda, 'cs') ||
    (a.cislo ?? Infinity) - (b.cislo ?? Infinity) ||
    a.createdAt.localeCompare(b.createdAt)
  );
}

// pro výběr stromu ve formulářích - seřazené, stejné odrůdy pod sebou podle čísla
export function seznamStromu(stromy: Strom[]): PolozkaStromu[] {
  const popisy = popisyStromu(stromy);
  return [...stromy].sort(porovnat).map((strom) => ({ strom, popis: popisy.get(strom.id) ?? druhAOdruda(strom) }));
}
