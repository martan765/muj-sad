import type { Opakovani } from '../models/ukol';

import { formatDate, parseDate, pridatDny } from './datum';

// 31. 1. + 1 měsíc = 28. (29.) 2., ne 3. 3.
export function pridatMesice(datum: string, mesice: number): string {
  const d = parseDate(datum);
  const den = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + mesice);
  const dnuVMesici = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(den, dnuVMesici));
  return formatDate(d);
}

function posunout(datum: string, opakovani: Opakovani): string {
  switch (opakovani.jednotka) {
    case 'den':
      return pridatDny(datum, opakovani.kazdych);
    case 'mesic':
      return pridatMesice(datum, opakovani.kazdych);
    case 'rok':
      return pridatMesice(datum, opakovani.kazdych * 12);
  }
}

// Další termín po odškrtnutí. Počítá se od původního termínu, aby se roční úkol
// nesunul (řez v březnu zůstane v březnu), ale vždy vyjde až po dnešku -
// úkol odškrtnutý se zpožděním tak nevytvoří další, který je hned po termínu.
export function pristiTermin(termin: string, opakovani: Opakovani, dnes: string): string {
  if (opakovani.kazdych < 1) {
    return pridatDny(dnes, 1);
  }
  let dalsi = posunout(termin, opakovani);
  // pojistka proti nekonečné smyčce u nesmyslných dat
  for (let i = 0; dalsi <= dnes && i < 10000; i++) {
    dalsi = posunout(dalsi, opakovani);
  }
  return dalsi;
}

export function stejneOpakovani(a: Opakovani | undefined, b: Opakovani | undefined): boolean {
  return a?.kazdych === b?.kazdych && a?.jednotka === b?.jednotka;
}

// { 7, den } → „Každý týden“, { 10, den } → „Každých 10 dní“, { 1, rok } → „Každý rok“
export function popisOpakovani(opakovani: Opakovani): string {
  const { kazdych, jednotka } = opakovani;
  if (jednotka === 'den' && kazdych % 7 === 0) {
    const tydny = kazdych / 7;
    return tvar(tydny, 'Každý týden', 'Každé % týdny', 'Každých % týdnů');
  }
  if (jednotka === 'den') {
    return tvar(kazdych, 'Každý den', 'Každé % dny', 'Každých % dní');
  }
  if (jednotka === 'mesic') {
    return tvar(kazdych, 'Každý měsíc', 'Každé % měsíce', 'Každých % měsíců');
  }
  return tvar(kazdych, 'Každý rok', 'Každé % roky', 'Každých % let');
}

function tvar(pocet: number, jeden: string, dva: string, pet: string): string {
  if (pocet === 1) return jeden;
  return (pocet >= 2 && pocet <= 4 ? dva : pet).replace('%', String(pocet));
}
