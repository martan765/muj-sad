// rozměry v metrech
export const VYCHOZI_ROZMERY_SADU = { sirka: 40, vyska: 30 } as const;

export const ROZMER_SADU = { min: 1, max: 500 } as const;

// GPS souřadnice ve stupních (WGS 84)
export interface Poloha {
  lat: number;
  lng: number;
}

export interface Sad {
  id: string;
  nazev: string;
  sirka: number;
  vyska: number;
  poznamka?: string;
  // kvůli počasí, nepovinná
  poloha?: Poloha;
  // adresa k poloze z Mapy.cz, uložená, ať se nemusí pokaždé dohledávat
  adresa?: string;
  // sady blízko sebe můžou sdílet polohu jiného sadu (a tím i jedno načtení počasí)
  polohaZeSadu?: string;
  createdAt: string;
}

export function jePlatnyRozmer(hodnota: unknown): hodnota is number {
  return (
    typeof hodnota === 'number' && Number.isFinite(hodnota) && hodnota >= ROZMER_SADU.min && hodnota <= ROZMER_SADU.max
  );
}

// 49.22654, 17.66701 → „49,22654° s. š., 17,66701° v. d.“
export function popisPolohy(poloha: Poloha): string {
  const cislo = (n: number): string => Math.abs(n).toLocaleString('cs-CZ', { maximumFractionDigits: 5 });
  return `${cislo(poloha.lat)}° ${poloha.lat >= 0 ? 's' : 'j'}. š., ${cislo(poloha.lng)}° ${poloha.lng >= 0 ? 'v' : 'z'}. d.`;
}

// 48.5 × 30 → „48,5 × 30 m“
export function popisRozmeru(rozmery: { sirka: number; vyska: number }): string {
  const cislo = (n: number): string => n.toLocaleString('cs-CZ', { maximumFractionDigits: 1 });
  return `${cislo(rozmery.sirka)} × ${cislo(rozmery.vyska)} m`;
}
