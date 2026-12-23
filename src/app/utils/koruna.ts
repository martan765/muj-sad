import type { DruhStromu, Strom } from '../models/strom';

// Jak velká je koruna stromu na mapě (průměr v metrech). Roste se stářím stromu,
// ať mladé stromky vypadají jako mladé a vzrostlé jako vzrostlé - jako na plánku zahrady.
// Čísla jsou přibližná pro běžně řezané stromy na středně bujných podnožích.

// průměr koruny čerstvě vysazeného stromku
const KORUNA_PRI_VYSADBE_M = 1.6;
// o kolik koruna přibude za rok
const PRIRUSTEK_ZA_ROK_M = 0.45;
// dospělá koruna podle druhu
const MAX_KORUNA_M: Record<DruhStromu, number> = {
  Jabloň: 5,
  Hrušeň: 5,
  Švestka: 5,
  Třešeň: 6,
  Višeň: 4,
  Meruňka: 4.5,
  Broskvoň: 4,
  Ořešák: 8,
  Jiný: 5,
};

const DEN_MS = 24 * 60 * 60 * 1000;

export function stariVLetech(datumVysadby: string, dnes: string): number {
  const rozdil = Date.parse(dnes) - Date.parse(datumVysadby);
  return Number.isFinite(rozdil) ? Math.max(0, rozdil / DEN_MS / 365.25) : 0;
}

export function prumerKoruny(strom: Pick<Strom, 'druh' | 'datumVysadby'>, dnes: string): number {
  const roky = stariVLetech(strom.datumVysadby, dnes);
  const max = MAX_KORUNA_M[strom.druh] ?? MAX_KORUNA_M.Jiný;
  return Math.min(max, KORUNA_PRI_VYSADBE_M + roky * PRIRUSTEK_ZA_ROK_M);
}
