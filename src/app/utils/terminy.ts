import type { Ukol } from '../models/ukol';

import { parseDate, pridatDny } from './datum';

export type SkupinaTerminu = 'poTerminu' | 'dnes' | 'tentoTyden' | 'pozdeji';

export const NAZVY_SKUPIN: Record<SkupinaTerminu, string> = {
  poTerminu: 'Po termínu',
  dnes: 'Dnes',
  tentoTyden: 'Tento týden',
  pozdeji: 'Později',
};

const PORADI_SKUPIN: SkupinaTerminu[] = ['poTerminu', 'dnes', 'tentoTyden', 'pozdeji'];

export interface SkupinaUkolu {
  skupina: SkupinaTerminu;
  nazev: string;
  ukoly: Ukol[];
}

// neděle aktuálního týdne (týden začíná pondělím)
export function konecTydne(dnes: string): string {
  const denVTydnu = (parseDate(dnes).getDay() + 6) % 7;
  return pridatDny(dnes, 6 - denVTydnu);
}

export function skupinaTerminu(termin: string, dnes: string): SkupinaTerminu {
  if (termin < dnes) return 'poTerminu';
  if (termin === dnes) return 'dnes';
  if (termin <= konecTydne(dnes)) return 'tentoTyden';
  return 'pozdeji';
}

// nehotové úkoly rozdělené podle termínu, prázdné skupiny se vynechají
export function rozdelitPodleTerminu(ukoly: Ukol[], dnes: string): SkupinaUkolu[] {
  const serazene = ukoly
    .filter((ukol) => !ukol.hotovo)
    .sort((a, b) => a.termin.localeCompare(b.termin) || a.createdAt.localeCompare(b.createdAt));

  return PORADI_SKUPIN.map((skupina) => ({
    skupina,
    nazev: NAZVY_SKUPIN[skupina],
    ukoly: serazene.filter((ukol) => skupinaTerminu(ukol.termin, dnes) === skupina),
  })).filter((s) => s.ukoly.length > 0);
}

export function pocetPoTerminu(ukoly: Ukol[], dnes: string): number {
  return ukoly.filter((ukol) => !ukol.hotovo && ukol.termin < dnes).length;
}

// krátký popis termínu do seznamu: dnes, zítra, včera, jinak datum
export function popisTerminu(termin: string, dnes: string): string {
  if (termin === dnes) return 'dnes';
  if (termin === pridatDny(dnes, 1)) return 'zítra';
  if (termin === pridatDny(dnes, -1)) return 'včera';
  const [rok, mesic, den] = termin.split('-').map(Number);
  return rok === Number(dnes.slice(0, 4)) ? `${den}. ${mesic}.` : `${den}. ${mesic}. ${rok}`;
}
