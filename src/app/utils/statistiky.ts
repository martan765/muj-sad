import type { Sad } from '../models/sad';
import type { StavStromu, Strom } from '../models/strom';
import { BARVY_DRUHU, BARVY_STAVU, DRUHY_STROMU, STAVY_STROMU } from '../models/strom';
import type { Ukol } from '../models/ukol';

import { parseDate } from './datum';

// jeden řádek pruhového grafu, podil je 0-1 z celkového počtu
export interface PolozkaGrafu {
  nazev: string;
  pocet: number;
  podil: number;
  barva: string;
}

export interface StromKPozornosti {
  strom: Strom;
  duvod: string;
}

export function vymera(sad: Pick<Sad, 'sirka' | 'vyska'>): number {
  return Math.round(sad.sirka * sad.vyska * 100) / 100;
}

function stav(strom: Strom): StavStromu {
  return strom.stav ?? 'Zdravý';
}

// jen druhy, které v sadu jsou, od nejpočetnějšího
export function poctyPodleDruhu(stromy: Strom[]): PolozkaGrafu[] {
  return DRUHY_STROMU.map((druh) => ({ druh, pocet: stromy.filter((s) => s.druh === druh).length }))
    .filter((d) => d.pocet > 0)
    .sort((a, b) => b.pocet - a.pocet)
    .map(({ druh, pocet }) => ({ nazev: druh, pocet, podil: pocet / stromy.length, barva: BARVY_DRUHU[druh] }));
}

// všechny stavy včetně nulových, ať je vidět i „0 nemocných“
export function poctyPodleStavu(stromy: Strom[]): PolozkaGrafu[] {
  return STAVY_STROMU.map((s) => {
    const pocet = stromy.filter((strom) => stav(strom) === s).length;
    return { nazev: s, pocet, podil: stromy.length ? pocet / stromy.length : 0, barva: BARVY_STAVU[s] };
  });
}

// nemocné a potřebné péče nahoře, pak stromy, které nejsou na mapě
export function stromyKPozornosti(stromy: Strom[]): StromKPozornosti[] {
  const poradi = (strom: Strom): number => {
    if (stav(strom) === 'Nemocný') return 0;
    if (stav(strom) === 'Vyžaduje péči') return 1;
    return 2;
  };

  return stromy
    .filter((strom) => poradi(strom) < 2 || !strom.pozice)
    .sort((a, b) => poradi(a) - poradi(b) || a.odruda.localeCompare(b.odruda, 'cs'))
    .map((strom) => {
      const duvody = [poradi(strom) < 2 ? stav(strom) : null, strom.pozice ? null : 'není na mapě'].filter(Boolean);
      const duvod = duvody.join(' · ');
      return { strom, duvod: duvod.charAt(0).toUpperCase() + duvod.slice(1) };
    });
}

// stáří v letech i s desetinami (365,25 dne na rok)
export function stariVLetech(datumVysadby: string, dnes: string): number {
  const dny = (parseDate(dnes).getTime() - parseDate(datumVysadby).getTime()) / 86_400_000;
  return Math.max(0, dny / 365.25);
}

export function prumerneStari(stromy: Strom[], dnes: string): number | null {
  if (!stromy.length) {
    return null;
  }
  const soucet = stromy.reduce((suma, strom) => suma + stariVLetech(strom.datumVysadby, dnes), 0);
  return soucet / stromy.length;
}

export function nejstarsiStrom(stromy: Strom[]): Strom | null {
  return stromy.reduce<Strom | null>((nej, s) => (!nej || s.datumVysadby < nej.datumVysadby ? s : nej), null);
}

// 0,4 → „méně než rok“, 1 → „1 rok“, 3 → „3 roky“, 4,5 → „4,5 roku“, 7 → „7 let“
export function popisLet(roky: number): string {
  const zaokrouhleno = Math.round(roky * 10) / 10;
  if (zaokrouhleno < 1) {
    return 'méně než rok';
  }
  if (!Number.isInteger(zaokrouhleno)) {
    return `${zaokrouhleno.toFixed(1).replace('.', ',')} roku`;
  }
  if (zaokrouhleno === 1) return '1 rok';
  if (zaokrouhleno <= 4) return `${zaokrouhleno} roky`;
  return `${zaokrouhleno} let`;
}

// nehotové úkoly s nejbližším termínem (i ty po termínu)
export function nejblizsiUkoly(ukoly: Ukol[], pocet = 3): Ukol[] {
  return ukoly
    .filter((ukol) => !ukol.hotovo)
    .sort((a, b) => a.termin.localeCompare(b.termin) || a.createdAt.localeCompare(b.createdAt))
    .slice(0, pocet);
}
