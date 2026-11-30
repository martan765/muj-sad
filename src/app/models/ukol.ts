export const TYPY_UKOLU = ['Řez', 'Postřik', 'Hnojení', 'Zálivka', 'Sklizeň', 'Ošetření', 'Jiný'] as const;

export type TypUkolu = (typeof TYPY_UKOLU)[number];

// ikona z ionicons a barva, podobně jako BARVY_DRUHU u stromů
export const VZHLED_TYPU: Record<TypUkolu, { ikona: string; barva: string }> = {
  Řez: { ikona: 'cut-outline', barva: '#6d4c41' },
  Postřik: { ikona: 'flask-outline', barva: '#00838f' },
  Hnojení: { ikona: 'flower-outline', barva: '#558b2f' },
  Zálivka: { ikona: 'water-outline', barva: '#1565c0' },
  Sklizeň: { ikona: 'basket-outline', barva: '#c62828' },
  Ošetření: { ikona: 'medkit-outline', barva: '#ef6c00' },
  Jiný: { ikona: 'ellipsis-horizontal-circle-outline', barva: '#6b7b8c' },
};

export interface Ukol {
  id: string;
  sadId: string;
  // bez stromu = úkol pro celý sad
  stromId?: string;
  typ: TypUkolu;
  nazev: string;
  // YYYY-MM-DD
  termin: string;
  poznamka?: string;
  hotovo: boolean;
  hotovoDne?: string;
  createdAt: string;
}
