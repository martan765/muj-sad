import type { TypUkolu } from './ukol';
import { TYPY_UKOLU } from './ukol';

// Typy záznamů jsou stejné jako u úkolů - hotový úkol se tak do deníku propíše 1:1.
export type TypZaznamu = TypUkolu;
export const TYPY_ZAZNAMU = TYPY_UKOLU;

export const JEDNOTKY_SKLIZNE = ['kg', 'ks', 'bedny', 'kýble'] as const;
export type JednotkaSklizne = (typeof JEDNOTKY_SKLIZNE)[number];
export const VYCHOZI_JEDNOTKA: JednotkaSklizne = 'kg';

// Co se v sadu stalo - deník stromu, evidence sklizně a postřiků.
export interface Zaznam {
  id: string;
  sadId: string;
  // bez stromu = celý sad (postřik nebo hnojení bývá na celý sad)
  stromId?: string;
  typ: TypZaznamu;
  // YYYY-MM-DD
  datum: string;
  poznamka?: string;
  // jen u sklizně
  mnozstvi?: number;
  jednotka?: JednotkaSklizne;
  // jen u postřiku
  pripravek?: string;
  davka?: string;
  // dny od postřiku, kdy se ještě nesmí sklízet
  ochrannaLhuta?: number;
  // záznam vznikl odškrtnutím tohoto úkolu (při vrácení úkolu se zase smaže)
  ukolId?: string;
  createdAt: string;
}
