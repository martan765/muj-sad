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

/** Nejběžnější podnože pro jednotlivé druhy – nabízí se jako rychlá volba ve formuláři. */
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

/** Barva druhu pro avatar v seznamu stromů. */
export const BARVY_DRUHU: Record<DruhStromu, string> = {
  Jabloň: '#c62828',
  Hrušeň: '#6d8a17',
  Švestka: '#5e35b1',
  Třešeň: '#ad1457',
  Višeň: '#880e4f',
  Meruňka: '#e65100',
  Broskvoň: '#d84315',
  Ořešák: '#795548',
  Jiný: '#6b7b8c',
};

export interface Strom {
  id: string;
  druh: DruhStromu;
  odruda: string;
  /** Datum výsadby ve formátu YYYY-MM-DD */
  datumVysadby: string;
  podnoz?: string;
  poznamka?: string;
  createdAt: string;
}
