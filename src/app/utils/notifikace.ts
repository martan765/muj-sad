import type { Sad } from '../models/sad';
import type { Strom } from '../models/strom';
import type { Ukol } from '../models/ukol';
import type { Zaznam } from '../models/zaznam';

import { formatDate, parseDate, pridatDny } from './datum';
import { popisStromu } from './popis-stromu';
import { sklizetOd } from './zaznamy';

export interface NastaveniNotifikaci {
  // ranní souhrn úkolů
  zapnuto: boolean;
  // „07:00“
  cas: string;
  // upozornění, že skončila ochranná lhůta
  lhuty: boolean;
}

export const VYCHOZI_NASTAVENI: NastaveniNotifikaci = { zapnuto: false, cas: '07:00', lhuty: true };

export type DruhNotifikace = 'ukoly' | 'lhuta';

export interface PlanovanaNotifikace {
  id: number;
  at: Date;
  title: string;
  body: string;
  druh: DruhNotifikace;
}

// na kolik dní dopředu plánujeme - po otevření appky se plán stejně přepočítá
export const DNI_DOPREDU = 7;

// Id musí být celé číslo (Android int). Den a druh → 202612211, takže
// přeplánování přepíše stejné notifikace a nevzniknou duplicity.
export function idNotifikace(datum: string, druh: DruhNotifikace): number {
  return Number(datum.replaceAll('-', '')) * 10 + (druh === 'ukoly' ? 1 : 2);
}

export function jeNaseId(id: number): boolean {
  return id >= 1_000_000_00 && id % 10 >= 1 && id % 10 <= 2;
}

// „07:00“ → Date toho dne v místním čase
export function casDne(datum: string, cas: string): Date {
  const d = parseDate(datum);
  const [hodiny, minuty] = cas.split(':').map(Number);
  d.setHours(hodiny || 0, minuty || 0, 0, 0);
  return d;
}

export function jePlatnyCas(cas: unknown): cas is string {
  return typeof cas === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(cas);
}

function pocetUkolu(pocet: number): string {
  if (pocet === 1) return '1 úkol';
  if (pocet >= 2 && pocet <= 4) return `${pocet} úkoly`;
  return `${pocet} úkolů`;
}

// Ranní souhrn: co je na ten den, plus kolik zůstalo po termínu.
// Den bez nového úkolu ruší jen jednou - ráno po termínu („včera nestihnuto“),
// jinak by jediný zapomenutý úkol otravoval každý den.
function souhrnDne(ukoly: Ukol[], datum: string, sady: Sad[]): { title: string; body: string } | null {
  const otevrene = ukoly.filter((u) => !u.hotovo);
  const dnes = otevrene.filter((u) => u.termin === datum);
  const vcera = pridatDny(datum, -1);
  const poTerminu = otevrene.filter((u) => u.termin < datum);
  const pravePropadle = poTerminu.filter((u) => u.termin === vcera);
  if (!dnes.length && !pravePropadle.length) {
    return null;
  }

  // u víc sadů je potřeba vědět, kde - „Postřik (U chaty)“
  const vicSadu = new Set(otevrene.map((u) => u.sadId)).size > 1;
  const nazvySadu = new Map(sady.map((s) => [s.id, s.nazev]));
  const nazev = (u: Ukol): string =>
    vicSadu && nazvySadu.has(u.sadId) ? `${u.nazev} (${nazvySadu.get(u.sadId)})` : u.nazev;

  const casti: string[] = [];
  if (dnes.length) {
    const vypis = dnes.slice(0, 3).map(nazev).join(', ');
    casti.push(dnes.length > 3 ? `${vypis} a další (${dnes.length - 3})` : vypis);
  }
  if (poTerminu.length) {
    casti.push(`po termínu: ${poTerminu.length}`);
  }

  const title = dnes.length
    ? `Dnes v sadu: ${pocetUkolu(dnes.length)}`
    : `Nestihnuto: ${pocetUkolu(pravePropadle.length)}`;
  const body = dnes.length
    ? casti.join(' · ')
    : `${pravePropadle.map(nazev).join(', ')} · po termínu: ${poTerminu.length}`;
  return { title, body };
}

// Všechny notifikace na příštích DNI_DOPREDU dní. Dnešní jen, pokud jejich čas ještě nenastal.
export function naplanovat(
  data: { ukoly: Ukol[]; zaznamy: Zaznam[]; sady: Sad[]; stromy: Strom[] },
  nastaveni: NastaveniNotifikaci,
  ted: Date,
): PlanovanaNotifikace[] {
  if (!nastaveni.zapnuto) {
    return [];
  }
  const cas = jePlatnyCas(nastaveni.cas) ? nastaveni.cas : VYCHOZI_NASTAVENI.cas;
  const dnes = formatDate(ted);
  const dny = Array.from({ length: DNI_DOPREDU }, (_, i) => pridatDny(dnes, i)).filter(
    (datum) => casDne(datum, cas) > ted,
  );

  const plan: PlanovanaNotifikace[] = [];
  for (const datum of dny) {
    const souhrn = souhrnDne(data.ukoly, datum, data.sady);
    if (souhrn) {
      plan.push({ id: idNotifikace(datum, 'ukoly'), at: casDne(datum, cas), druh: 'ukoly', ...souhrn });
    }
  }

  if (nastaveni.lhuty) {
    const stromy = new Map(data.stromy.map((s) => [s.id, s]));
    const nazvySadu = new Map(data.sady.map((s) => [s.id, s.nazev]));
    const vicSadu = data.sady.length > 1;
    // víc postřiků se stejným koncem lhůty = jedna notifikace
    const podleDne = new Map<string, string[]>();
    for (const zaznam of data.zaznamy) {
      const od = sklizetOd(zaznam);
      if (!od || !dny.includes(od)) continue;
      const strom = zaznam.stromId ? stromy.get(zaznam.stromId) : undefined;
      const kde = strom ? popisStromu(strom) : vicSadu ? (nazvySadu.get(zaznam.sadId) ?? 'celý sad') : 'celý sad';
      const co = zaznam.pripravek ? `${zaznam.pripravek} (${kde})` : kde;
      podleDne.set(od, [...(podleDne.get(od) ?? []), co]);
    }
    for (const [datum, co] of podleDne) {
      plan.push({
        id: idNotifikace(datum, 'lhuta'),
        at: casDne(datum, cas),
        druh: 'lhuta',
        title: 'Od dneška můžete sklízet',
        body: `Skončila ochranná lhůta po postřiku: ${co.join(', ')}`,
      });
    }
  }

  return plan.sort((a, b) => a.at.getTime() - b.at.getTime() || a.id - b.id);
}
