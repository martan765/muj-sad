import type { DenMinuly, DenPredpovedi, HodinaPocasi } from '../models/pocasi';
import type { DruhStromu, Strom } from '../models/strom';

import { formatDate, pridatDny } from './datum';
import { kdy, stupne } from './pocasi';

// Varování z předpovědi, která se týkají sadu: mráz v době květu, strupovitost a sucho.
// Všechno je orientační - počasí z modelu pro okolí, ne čidlo přímo v sadu.

export type DruhVarovani = 'mraz' | 'strupovitost' | 'sucho';

export interface Varovani {
  druh: DruhVarovani;
  // vysoká = udělat něco hned (zakrýt, stříkat), střední = počítat s tím
  vysoke: boolean;
  titulek: string;
  detail: string;
}

// ---------- mráz v květu ----------

// Kdy zhruba kvete (od poupat po odkvět) v nížinách a středních polohách ČR, „MM-DD“.
// Ve vyšších polohách je to o týden až dva později, proto rozsahy berou spíš víc.
export const KVETENI: Record<DruhStromu, readonly [string, string]> = {
  Meruňka: ['03-15', '04-20'],
  Broskvoň: ['03-25', '04-25'],
  Třešeň: ['04-01', '05-05'],
  Švestka: ['04-01', '05-05'],
  Hrušeň: ['04-01', '05-05'],
  Višeň: ['04-10', '05-10'],
  Jabloň: ['04-20', '05-20'],
  Ořešák: ['04-20', '05-25'],
  Jiný: ['03-15', '05-25'],
};

const MNOZNE: Record<DruhStromu, string> = {
  Meruňka: 'meruňky',
  Broskvoň: 'broskvoně',
  Třešeň: 'třešně',
  Švestka: 'švestky',
  Hrušeň: 'hrušně',
  Višeň: 'višně',
  Jabloň: 'jabloně',
  Ořešák: 'ořešáky',
  Jiný: 'ostatní stromy',
};

export function kvete(druh: DruhStromu, datum: string): boolean {
  const [od, doDne] = KVETENI[druh];
  const mesicDen = datum.slice(5);
  return mesicDen >= od && mesicDen <= doDne;
}

// „meruňky, broskvoně a třešně“
export function vyjmenovat(polozky: string[]): string {
  if (polozky.length <= 1) return polozky[0] ?? '';
  return `${polozky.slice(0, -1).join(', ')} a ${polozky[polozky.length - 1]}`;
}

// druhy, které v sadu rostou, v pořadí podle KVETENI (od nejdřív kvetoucích)
export function druhySadu(stromy: Strom[]): DruhStromu[] {
  const druhy = new Set(stromy.map((s) => s.druh));
  return (Object.keys(KVETENI) as DruhStromu[]).filter((d) => druhy.has(d));
}

// Teplota z předpovědi je ve 2 m - u země bývá za jasné noci o 2-3 °C chladněji,
// proto už +1 °C znamená riziko přízemního mrazíku.
const PRIZEMNI_MRAZIK = 1;
// od −2 °C už otevřené květy spolehlivě namrzají
const POSKOZENI_KVETU = -2;
// mimo květ hlídáme jen silné mrazy, kdy můžou pomrznout mladé stromy a broskvoně
const SILNY_MRAZ = -20;

export function varovaniMrazu(dny: DenPredpovedi[], stromy: Strom[], dnes: string): Varovani | null {
  // prázdný sad (nebo jen „Jiný“) hlídá celé jaro
  const druhy = druhySadu(stromy);
  const hlidane = druhy.length ? druhy : (['Jiný'] as DruhStromu[]);

  const vKvetu = dny
    .map((den) => ({ den, kvetou: hlidane.filter((d) => kvete(d, den.datum)) }))
    .filter((x) => x.kvetou.length && x.den.min <= PRIZEMNI_MRAZIK);
  if (vKvetu.length) {
    // nejchladnější, při shodě nejbližší
    const { den, kvetou } = vKvetu.reduce((nej, x) => (x.den.min < nej.den.min ? x : nej));
    const ktere = kvetou.includes('Jiný') && kvetou.length === 1 ? 'stromy' : vyjmenovat(kvetou.map((d) => MNOZNE[d]));
    const rada = 'Menší stromy přes noc zakryjte netkanou textilií, večer zalijte půdu - vlhká drží teplo.';
    const kdyDen = kdy(den.datum, dnes);
    if (den.min <= POSKOZENI_KVETU) {
      return {
        druh: 'mraz',
        vysoke: true,
        titulek: `Mráz ${stupne(den.min)} °C ${kdyDen} - hrozí poškození květů`,
        detail: `V květu jsou ${ktere}. ${rada}`,
      };
    }
    return {
      druh: 'mraz',
      vysoke: den.min <= 0,
      titulek: den.min <= 0 ? `Mrazík ${stupne(den.min)} °C ${kdyDen} v době květu` : `Přízemní mrazík ${kdyDen}`,
      detail:
        den.min <= 0
          ? `V květu jsou ${ktere}. ${rada}`
          : `Vzduch bude mít jen ${stupne(den.min)} °C, u země může mrznout. V květu jsou ${ktere}.`,
    };
  }

  const silny = dny.filter((d) => d.min <= SILNY_MRAZ);
  if (silny.length) {
    const den = silny.reduce((nej, d) => (d.min < nej.min ? d : nej));
    return {
      druh: 'mraz',
      vysoke: true,
      titulek: `Silný mráz ${stupne(den.min)} °C ${kdy(den.datum, dnes)}`,
      detail: 'Mladé stromy, meruňky a broskvoně můžou pomrznout - obalte kmínky a přihrňte ke kořenům mulč.',
    };
  }
  return null;
}

// ---------- strupovitost (Millsova tabulka) ----------

// Kolik hodin musí být listy mokré, aby askospory strupovitosti jabloně nakazily list,
// podle průměrné teploty (upravená Millsova tabulka, MacHardy a Gadoury 1989). Lehká infekce.
const MILLS: Record<number, number> = {
  1: 40,
  2: 35,
  3: 30,
  4: 28,
  5: 21,
  6: 18,
  7: 15,
  8: 13,
  9: 12,
  10: 11,
  11: 9,
  12: 9,
  13: 8,
  14: 7,
  15: 7,
  16: 7,
  17: 6,
  18: 6,
  19: 6,
  20: 6,
  21: 6,
  22: 6,
  23: 7,
  24: 8,
  25: 11,
};

// null = při té teplotě se infekce nepočítá (moc zima nebo horko)
export function hodinNaInfekci(teplota: number): number | null {
  return MILLS[Math.round(teplota)] ?? null;
}

export interface VlhkeObdobi {
  // první a poslední mokrá hodina
  od: string;
  do: string;
  // počet mokrých hodin
  hodin: number;
  // průměrná teplota mokrých hodin
  teplota: number;
  // pršelo - bez deště se askospory neuvolní, samotná rosa nestačí
  dest: boolean;
}

// mokro = prší, nebo vlhkost vzduchu aspoň 90 % (rosa, mlha)
const MOKRO_VLHKOST = 90;
const MOKRO_SRAZKY = 0.1;
const DEST = 0.2;
// krátké oschnutí (do 4 h) období nepřeruší
const MAX_PRESTAVKA = 4;

export function vlhkaObdobi(hodiny: HodinaPocasi[]): VlhkeObdobi[] {
  const obdobi: VlhkeObdobi[] = [];
  let aktualni: { od: string; do: string; hodin: number; soucet: number; dest: boolean } | null = null;
  let sucho = 0;

  const uzavrit = (): void => {
    if (aktualni) {
      const { od, do: konec, hodin, soucet, dest } = aktualni;
      obdobi.push({ od, do: konec, hodin, teplota: Math.round((soucet / hodin) * 10) / 10, dest });
    }
    aktualni = null;
  };

  for (const h of hodiny) {
    const mokro = h.srazky >= MOKRO_SRAZKY || h.vlhkost >= MOKRO_VLHKOST;
    if (!mokro) {
      sucho++;
      if (sucho > MAX_PRESTAVKA) uzavrit();
      continue;
    }
    sucho = 0;
    aktualni ??= { od: h.cas, do: h.cas, hodin: 0, soucet: 0, dest: false };
    aktualni.do = h.cas;
    aktualni.hodin++;
    aktualni.soucet += h.teplota;
    aktualni.dest ||= h.srazky >= DEST;
  }
  uzavrit();
  return obdobi;
}

export function jeInfekce(obdobi: VlhkeObdobi): boolean {
  const potreba = hodinNaInfekci(obdobi.teplota);
  return obdobi.dest && potreba !== null && obdobi.hodin >= potreba;
}

// askospory létají od rašení zhruba do konce června
const SEZONA_STRUPOVITOSTI = ['04-01', '06-30'] as const;
// kurativní (zastavující) přípravky působí asi 3 dny od začátku infekce
const KURATIVNI_HODIN = 72;

function hodinaTed(ted: Date): string {
  return `${formatDate(ted)}T${String(ted.getHours()).padStart(2, '0')}:00`;
}

function posunoutHodiny(cas: string, hodin: number): string {
  const [datum, hodina] = cas.split('T');
  const celkem = Number(hodina.slice(0, 2)) + hodin;
  const dny = Math.floor(celkem / 24);
  return `${pridatDny(datum, dny)}T${String(celkem - dny * 24).padStart(2, '0')}:00`;
}

// „včera“, „dnes“, „zítra“, „ve čtvrtek“
function kdyKolem(datum: string, dnes: string): string {
  if (datum === pridatDny(dnes, -1)) return 'včera';
  if (datum === pridatDny(dnes, -2)) return 'předevčírem';
  return kdy(datum, dnes);
}

function popisObdobi(o: VlhkeObdobi): string {
  return `${o.hodin} h mokra při ${String(o.teplota).replace('.', ',')} °C`;
}

export function varovaniStrupovitosti(
  hodiny: HodinaPocasi[],
  stromy: Strom[],
  ted: Date,
  // datum posledního postřiku v sadu, pokud nějaký byl
  posledniPostrik: string | null = null,
): Varovani | null {
  const dnes = formatDate(ted);
  const mesicDen = dnes.slice(5);
  const ohrozene = stromy.some((s) => s.druh === 'Jabloň' || s.druh === 'Hrušeň');
  if (!ohrozene || mesicDen < SEZONA_STRUPOVITOSTI[0] || mesicDen > SEZONA_STRUPOVITOSTI[1]) {
    return null;
  }

  const nyni = hodinaTed(ted);
  const infekce = vlhkaObdobi(hodiny).filter(jeInfekce);

  // proběhlá (nebo právě probíhající) infekce, na kterou ještě zabere kurativní postřik
  const probehla = infekce
    .filter((o) => o.od <= nyni && posunoutHodiny(o.od, KURATIVNI_HODIN) > nyni)
    // po infekci už se stříkalo - je vyřešeno
    .filter((o) => !posledniPostrik || posledniPostrik < o.od.slice(0, 10))
    .at(-1);
  if (probehla) {
    const konec = posunoutHodiny(probehla.od, KURATIVNI_HODIN);
    return {
      druh: 'strupovitost',
      vysoke: true,
      titulek: `Podmínky pro strupovitost ${kdyKolem(probehla.od.slice(0, 10), dnes)}`,
      detail:
        `${popisObdobi(probehla)} stačí k nákaze jabloní a hrušní. ` +
        `Pokud stromy nebyly chráněné postřikem, zastavující (kurativní) postřik nejpozději ` +
        `${kdy(konec.slice(0, 10), dnes)} do ${Number(konec.slice(11, 13))} h.`,
    };
  }

  const hrozi = infekce.find((o) => o.od > nyni);
  if (hrozi) {
    return {
      druh: 'strupovitost',
      vysoke: false,
      titulek: `Hrozí strupovitost ${kdy(hrozi.od.slice(0, 10), dnes)}`,
      detail:
        `Předpověď: déšť a ${popisObdobi(hrozi)}. Ochranný postřik jabloní a hrušní je potřeba stihnout před deštěm.` +
        (posledniPostrik ? ` Naposledy stříkáno ${kdyKolem(posledniPostrik, dnes)}.` : ''),
    };
  }
  return null;
}

// ---------- srážky a zálivka ----------

export interface Srazky {
  // posledních 7 dní
  naprselo: number;
  // odhad výparu za 7 dní, null když ho API nevrátilo
  vypar: number | null;
  // příštích 7 dní včetně dneška
  vyhled: number;
}

function soucet(cisla: number[]): number {
  return Math.round(cisla.reduce((a, b) => a + b, 0) * 10) / 10;
}

export function srazkyZaTyden(minule: DenMinuly[], dny: DenPredpovedi[]): Srazky {
  const vypary = minule.map((d) => d.vypar);
  return {
    naprselo: soucet(minule.map((d) => d.srazky)),
    vypar: minule.length && vypary.every((v) => v !== null) ? soucet(vypary as number[]) : null,
    vyhled: soucet(dny.map((d) => d.srazky)),
  };
}

// zalévá se ve vegetaci
const SEZONA_ZALIVKY = ['04-01', '09-30'] as const;
// o kolik víc se muselo odpařit, než napršelo, aby to byl problém
const DEFICIT_MM = 15;
// když v příštích 3 dnech naprší aspoň tolik, zálivku nechat na počasí
const BRZY_ZAPRSI_MM = 5;
// mladé stromy mají kořeny mělko a suchem trpí nejvíc
const MLADY_STROM_LET = 3;

export function pocetMladychStromu(stromy: Strom[], dnes: string): number {
  const hranice = `${Number(dnes.slice(0, 4)) - MLADY_STROM_LET}${dnes.slice(4)}`;
  return stromy.filter((s) => s.datumVysadby > hranice).length;
}

export function varovaniSucha(srazky: Srazky, dny: DenPredpovedi[], stromy: Strom[], dnes: string): Varovani | null {
  const mesicDen = dnes.slice(5);
  if (srazky.vypar === null || mesicDen < SEZONA_ZALIVKY[0] || mesicDen > SEZONA_ZALIVKY[1]) {
    return null;
  }
  const deficit = srazky.vypar - srazky.naprselo;
  const brzy = soucet(dny.slice(0, 3).map((d) => d.srazky));
  if (deficit < DEFICIT_MM || brzy >= BRZY_ZAPRSI_MM) {
    return null;
  }
  const mladych = pocetMladychStromu(stromy, dnes);
  const koho = mladych
    ? `Zalijte hlavně mladé stromy (${mladych}), 20 až 30 litrů na strom.`
    : 'Mladé a čerstvě vysazené stromy zalijte 20 až 30 litry na strom.';
  return {
    druh: 'sucho',
    vysoke: deficit >= 2 * DEFICIT_MM,
    titulek: 'Sucho - stromy by potřebovaly zalít',
    detail: `Za týden napršelo ${cislo(srazky.naprselo)} mm, odpařilo se asi ${cislo(srazky.vypar)} mm a další 3 dny skoro nezaprší. ${koho}`,
  };
}

// 12.5 → „12,5“
export function cislo(hodnota: number): string {
  return String(Math.round(hodnota * 10) / 10).replace('.', ',');
}
