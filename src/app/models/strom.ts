export const DRUHY_STROMU = [
  'Jabloň',
  'Hrušeň',
  'Švestka',
  'Třešeň',
  'Višeň',
  'Meruňka',
  'Broskvoň',
  'Ořešák',
  'Jiný',
] as const;

export type DruhStromu = (typeof DRUHY_STROMU)[number];

/** Nejběžnější podnože pro jednotlivé druhy - nabízí se jako rychlá volba ve formuláři. */
export const BEZNE_PODNOZE: Record<DruhStromu, readonly string[]> = {
  Jabloň: ['M9', 'M26', 'MM106', 'A2', 'Semenáč'],
  Hrušeň: ['Kdoule MA', 'Kdoule MC', 'Pyrodwarf', 'Semenáč'],
  Švestka: ['Myrobalán', 'St. Julien A', 'Wangenheimova'],
  Třešeň: ['Ptáčnice', 'Gisela 5', 'Colt', 'Mahalebka'],
  Višeň: ['Mahalebka', 'Ptáčnice', 'Gisela 5'],
  Meruňka: ['Myrobalán', 'St. Julien A', 'Meruňkový semenáč'],
  Broskvoň: ['Broskvoňový semenáč', 'Myrobalán', 'GF 677'],
  Ořešák: ['Semenáč'],
  Jiný: [],
};

// barva druhu - avatar v seznamu, obdélníček na mapě a graf v přehledu
// dost tmavé, aby bílé písmeno na mapě mělo kontrast aspoň 4,5 : 1
export const BARVY_DRUHU: Record<DruhStromu, string> = {
  Jabloň: '#c62828',
  Hrušeň: '#5a7514',
  Švestka: '#5e35b1',
  Třešeň: '#ad1457',
  Višeň: '#880e4f',
  Meruňka: '#bf5600',
  Broskvoň: '#c53d12',
  Ořešák: '#795548',
  Jiný: '#5b6a7a',
};

export const STAVY_STROMU = ['Zdravý', 'Vyžaduje péči', 'Nemocný', 'Uschlý'] as const;

export type StavStromu = (typeof STAVY_STROMU)[number];

/** Barva stavu - na mapě, když se barví podle stavu. */
export const BARVY_STAVU: Record<StavStromu, string> = {
  Zdravý: '#2e7d32',
  'Vyžaduje péči': '#b35a00',
  Nemocný: '#c62828',
  Uschlý: '#6d4c41',
};

/** Pozice stromu na mapě v metrech od levého horního rohu sadu. */
export interface Pozice {
  x: number;
  y: number;
}

export interface Strom {
  id: string;
  // u nového stromu může být prázdné, doplní se aktivní sad
  sadId: string;
  druh: DruhStromu;
  odruda: string;
  /** Datum výsadby ve formátu YYYY-MM-DD */
  datumVysadby: string;
  podnoz?: string;
  poznamka?: string;
  /** Chybí u starších záznamů - pak se bere jako „Zdravý“. */
  stav?: StavStromu;
  /** Chybí, dokud strom někdo neumístí na mapu. */
  pozice?: Pozice;
  /** Pořadové číslo v sadu (č. 1, 2, 3…). Přidělí se samo a už se nemění, ať sedí se štítky na stromech. */
  cislo?: number;
  /** Vlastní název („U branky“) - rozliší stromy stejné odrůdy líp než číslo. */
  nazev?: string;
  createdAt: string;
}
