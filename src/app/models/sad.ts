// rozměry v metrech
export const VYCHOZI_ROZMERY_SADU = { sirka: 40, vyska: 30 } as const;

export const ROZMER_SADU = { min: 1, max: 500 } as const;

export interface Sad {
  id: string;
  nazev: string;
  sirka: number;
  vyska: number;
  poznamka?: string;
  createdAt: string;
}

export function jePlatnyRozmer(hodnota: unknown): hodnota is number {
  return (
    typeof hodnota === 'number' && Number.isFinite(hodnota) && hodnota >= ROZMER_SADU.min && hodnota <= ROZMER_SADU.max
  );
}

// 48.5 × 30 → „48,5 × 30 m“
export function popisRozmeru(rozmery: { sirka: number; vyska: number }): string {
  const cislo = (n: number): string => n.toLocaleString('cs-CZ', { maximumFractionDigits: 1 });
  return `${cislo(rozmery.sirka)} × ${cislo(rozmery.vyska)} m`;
}
