import type { Strom } from '../models/strom';
import type { JednotkaSklizne, Zaznam } from '../models/zaznam';
import { JEDNOTKY_SKLIZNE, VYCHOZI_JEDNOTKA } from '../models/zaznam';

import { pridatDny } from './datum';

export interface SoucetSklizne {
  jednotka: JednotkaSklizne;
  mnozstvi: number;
}

export interface RokSklizne {
  rok: number;
  soucty: SoucetSklizne[];
}

export interface OchrannaLhuta {
  zaznam: Zaznam;
  // YYYY-MM-DD, od kdy se smí sklízet
  sklizetOd: string;
}

export interface NejlepsiStrom {
  stromId: string;
  mnozstvi: number;
}

// nejnovější nahoře; ve stejný den naposledy zapsaný první
export function seraditZaznamy(zaznamy: Zaznam[]): Zaznam[] {
  return [...zaznamy].sort((a, b) => b.datum.localeCompare(a.datum) || b.createdAt.localeCompare(a.createdAt));
}

// 12.5 kg → „12,5 kg“, 1 bedny → „1 bedna“, 5 kýble → „5 kýblů“
export function popisMnozstvi(mnozstvi: number, jednotka: JednotkaSklizne = VYCHOZI_JEDNOTKA): string {
  const cislo = mnozstvi.toLocaleString('cs-CZ', { maximumFractionDigits: 2 });
  switch (jednotka) {
    case 'bedny':
      return `${cislo} ${tvar(mnozstvi, 'bedna', 'bedny', 'beden', 'bedny')}`;
    case 'kýble':
      return `${cislo} ${tvar(mnozstvi, 'kýbl', 'kýble', 'kýblů', 'kýblu')}`;
    default:
      return `${cislo} ${jednotka}`;
  }
}

function tvar(pocet: number, jeden: string, dva: string, pet: string, desetinne: string): string {
  if (!Number.isInteger(pocet)) return desetinne;
  if (pocet === 1) return jeden;
  if (pocet >= 2 && pocet <= 4) return dva;
  return pet;
}

// „25 kg · 3 bedny“
export function popisSouctu(soucty: SoucetSklizne[]): string {
  return soucty.map((s) => popisMnozstvi(s.mnozstvi, s.jednotka)).join(' · ');
}

// krátký popis do seznamu: „Sklizeň · 12 kg“, „Postřik · Kuprikol 50 WP“
export function shrnutiZaznamu(zaznam: Zaznam): string {
  if (zaznam.typ === 'Sklizeň' && zaznam.mnozstvi !== undefined) {
    return `${zaznam.typ} · ${popisMnozstvi(zaznam.mnozstvi, zaznam.jednotka)}`;
  }
  if (zaznam.typ === 'Postřik' && zaznam.pripravek) {
    return `${zaznam.typ} · ${zaznam.pripravek}`;
  }
  return zaznam.typ;
}

function jeSklizen(zaznam: Zaznam): zaznam is Zaznam & { mnozstvi: number } {
  return zaznam.typ === 'Sklizeň' && typeof zaznam.mnozstvi === 'number' && zaznam.mnozstvi > 0;
}

// sklizeň sečtená po jednotkách (kila s bednami sčítat nejde)
export function soucetSklizne(zaznamy: Zaznam[]): SoucetSklizne[] {
  const soucty = new Map<JednotkaSklizne, number>();
  for (const z of zaznamy.filter(jeSklizen)) {
    const jednotka = z.jednotka ?? VYCHOZI_JEDNOTKA;
    soucty.set(jednotka, (soucty.get(jednotka) ?? 0) + z.mnozstvi);
  }
  return JEDNOTKY_SKLIZNE.filter((j) => soucty.has(j)).map((jednotka) => ({
    jednotka,
    mnozstvi: Math.round(soucty.get(jednotka)! * 100) / 100,
  }));
}

// posledních pár let, kdy se něco sklidilo, nejnovější první
export function sklizenPodleRoku(zaznamy: Zaznam[], pocetLet = 5): RokSklizne[] {
  const roky = [...new Set(zaznamy.filter(jeSklizen).map((z) => Number(z.datum.slice(0, 4))))]
    .sort((a, b) => b - a)
    .slice(0, pocetLet);
  return roky.map((rok) => ({ rok, soucty: soucetSklizne(zaznamy.filter((z) => z.datum.startsWith(`${rok}-`))) }));
}

// jednotka, ve které se sklizeň zapisuje nejčastěji - podle ní se kreslí graf
export function hlavniJednotka(zaznamy: Zaznam[]): JednotkaSklizne | null {
  const pocty = new Map<JednotkaSklizne, number>();
  for (const z of zaznamy.filter(jeSklizen)) {
    const jednotka = z.jednotka ?? VYCHOZI_JEDNOTKA;
    pocty.set(jednotka, (pocty.get(jednotka) ?? 0) + 1);
  }
  let nejcastejsi: JednotkaSklizne | null = null;
  for (const jednotka of JEDNOTKY_SKLIZNE) {
    if ((pocty.get(jednotka) ?? 0) > (nejcastejsi ? pocty.get(nejcastejsi)! : 0)) {
      nejcastejsi = jednotka;
    }
  }
  return nejcastejsi;
}

// jednotka naposledy zapsané sklizně - předvyplní se do formuláře
export function posledniJednotka(zaznamy: Zaznam[]): JednotkaSklizne {
  return seraditZaznamy(zaznamy.filter(jeSklizen))[0]?.jednotka ?? VYCHOZI_JEDNOTKA;
}

// stromy, které v daném roce daly nejvíc (jen sklizně zapsané ke stromu)
export function nejvicSklizne(zaznamy: Zaznam[], rok: number, jednotka: JednotkaSklizne, pocet = 3): NejlepsiStrom[] {
  const soucty = new Map<string, number>();
  for (const z of zaznamy.filter(jeSklizen)) {
    if (z.stromId && z.datum.startsWith(`${rok}-`) && (z.jednotka ?? VYCHOZI_JEDNOTKA) === jednotka) {
      soucty.set(z.stromId, (soucty.get(z.stromId) ?? 0) + z.mnozstvi);
    }
  }
  return [...soucty]
    .map(([stromId, mnozstvi]) => ({ stromId, mnozstvi: Math.round(mnozstvi * 100) / 100 }))
    .sort((a, b) => b.mnozstvi - a.mnozstvi)
    .slice(0, pocet);
}

// postřik 1. 7. s lhůtou 7 dní → sklízet se smí od 8. 7.
export function sklizetOd(zaznam: Zaznam): string | null {
  if (zaznam.typ !== 'Postřik' || !zaznam.ochrannaLhuta || zaznam.ochrannaLhuta < 1) {
    return null;
  }
  return pridatDny(zaznam.datum, zaznam.ochrannaLhuta);
}

// postřiky, po kterých se dnes ještě nesmí sklízet; nejdelší lhůta první
export function aktivniLhuty(zaznamy: Zaznam[], dnes: string): OchrannaLhuta[] {
  return zaznamy
    .map((zaznam) => ({ zaznam, sklizetOd: sklizetOd(zaznam) }))
    .filter((l): l is OchrannaLhuta => l.sklizetOd !== null && l.sklizetOd > dnes && l.zaznam.datum <= dnes)
    .sort((a, b) => b.sklizetOd.localeCompare(a.sklizetOd));
}

// Platí pro strom: jeho vlastní postřiky i postřiky celého sadu. Vrací tu nejdelší.
export function lhutaStromu(zaznamy: Zaznam[], strom: Strom, dnes: string): OchrannaLhuta | null {
  return (
    aktivniLhuty(
      zaznamy.filter((z) => tykaSeStromu(z, strom)),
      dnes,
    )[0] ?? null
  );
}

// Deník stromu: jeho záznamy a k tomu postřiky celého sadu (kvůli lhůtám a zdraví stromu).
// Ostatní záznamy celého sadu (sklizeň za sad, zálivka…) by deník jednoho stromu jen zahlcovaly.
export function denikStromu(zaznamy: Zaznam[], strom: Strom): Zaznam[] {
  return seraditZaznamy(
    zaznamy.filter((z) => z.stromId === strom.id || (tykaSeStromu(z, strom) && z.typ === 'Postřik')),
  );
}

function tykaSeStromu(zaznam: Zaznam, strom: Strom): boolean {
  return zaznam.stromId === strom.id || (!zaznam.stromId && zaznam.sadId === strom.sadId);
}

// přípravky, které už uživatel použil, naposledy použitý první - nabízí se ve formuláři
export function pouzitePripravky(zaznamy: Zaznam[], pocet = 6): Zaznam[] {
  const videne = new Set<string>();
  const vysledek: Zaznam[] = [];
  for (const z of seraditZaznamy(zaznamy)) {
    const klic = z.pripravek?.trim().toLocaleLowerCase('cs');
    if (z.typ === 'Postřik' && klic && !videne.has(klic)) {
      videne.add(klic);
      vysledek.push(z);
    }
  }
  return vysledek.slice(0, pocet);
}

export interface MesicZaznamu {
  // YYYY-MM
  klic: string;
  // „Prosinec 2026“
  nazev: string;
  zaznamy: Zaznam[];
}

// pro dlouhý deník - nadpis po měsících, nejnovější nahoře
export function podleMesicu(zaznamy: Zaznam[]): MesicZaznamu[] {
  const mesice: MesicZaznamu[] = [];
  for (const zaznam of seraditZaznamy(zaznamy)) {
    const klic = zaznam.datum.slice(0, 7);
    let mesic = mesice.at(-1);
    if (mesic?.klic !== klic) {
      const [rok, cislo] = klic.split('-').map(Number);
      const nazev = new Date(rok, cislo - 1, 1).toLocaleDateString('cs-CZ', { month: 'long', year: 'numeric' });
      mesic = { klic, nazev: nazev.charAt(0).toUpperCase() + nazev.slice(1), zaznamy: [] };
      mesice.push(mesic);
    }
    mesic.zaznamy.push(zaznam);
  }
  return mesice;
}
