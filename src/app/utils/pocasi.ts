import type { DenPredpovedi, HodinaPocasi, OpenMeteoOdpoved, Pocasi, Predpoved } from '../models/pocasi';

import { pridatDny } from './datum';

// kódy počasí WMO, jak je vrací Open-Meteo
export function popisPocasi(kod: number): Pocasi {
  if (kod === 0) return { popis: 'Jasno', ikona: 'sunny-outline' };
  if (kod === 1) return { popis: 'Skoro jasno', ikona: 'partly-sunny-outline' };
  if (kod === 2) return { popis: 'Polojasno', ikona: 'partly-sunny-outline' };
  if (kod === 3) return { popis: 'Zataženo', ikona: 'cloudy-outline' };
  if (kod === 45 || kod === 48) return { popis: 'Mlha', ikona: 'cloud-outline' };
  if (kod >= 51 && kod <= 55) return { popis: 'Mrholení', ikona: 'rainy-outline' };
  if (kod === 56 || kod === 57) return { popis: 'Mrznoucí mrholení', ikona: 'rainy-outline' };
  if (kod >= 61 && kod <= 65) return { popis: 'Déšť', ikona: 'rainy-outline' };
  if (kod === 66 || kod === 67) return { popis: 'Mrznoucí déšť', ikona: 'rainy-outline' };
  if (kod >= 71 && kod <= 77) return { popis: 'Sněžení', ikona: 'snow-outline' };
  if (kod >= 80 && kod <= 82) return { popis: 'Přeháňky', ikona: 'rainy-outline' };
  if (kod === 85 || kod === 86) return { popis: 'Sněhové přeháňky', ikona: 'snow-outline' };
  if (kod === 95) return { popis: 'Bouřka', ikona: 'thunderstorm-outline' };
  if (kod === 96 || kod === 99) return { popis: 'Bouřka s kroupami', ikona: 'thunderstorm-outline' };
  return { popis: 'Neznámé počasí', ikona: 'cloudy-outline' };
}

function mm(hodnota: number | null | undefined): number {
  return Math.round((hodnota ?? 0) * 10) / 10;
}

// kolik hodin dozadu a dopředu potřebuje výpočet strupovitosti
const HODINY_ZPET_DNU = 3;
const HODINY_DOPREDU_DNU = 3;

// Z odpovědi API udělá náš model; teploty zaokrouhlí na celé stupně.
// API vrací i minulé dny (past_days) - ty jdou zvlášť do „minule“.
export function prevestOdpoved(odpoved: OpenMeteoOdpoved): Predpoved {
  const { current: c, daily: d, hourly: h } = odpoved;
  const dnes = c.time.slice(0, 10);
  const indexy = d.time.map((_, i) => i);
  const budouci = indexy.filter((i) => d.time[i] >= dnes);
  const minule = indexy.filter((i) => d.time[i] < dnes).slice(-7);
  const iDnes = budouci[0] ?? 0;

  const od = pridatDny(dnes, -HODINY_ZPET_DNU);
  const doDne = pridatDny(dnes, HODINY_DOPREDU_DNU);
  const hodiny: HodinaPocasi[] = [];
  h?.time.forEach((cas, i) => {
    const teplota = h.temperature_2m[i];
    const vlhkost = h.relative_humidity_2m[i];
    // chybějící hodnoty (okraj předpovědi) přeskočíme
    if (cas.slice(0, 10) < od || cas.slice(0, 10) >= doDne || teplota === null || vlhkost === null) return;
    hodiny.push({ cas, teplota, vlhkost, srazky: mm(h.precipitation[i]) });
  });

  return {
    dnes,
    aktualni: {
      teplota: Math.round(c.temperature_2m),
      pocitova: Math.round(c.apparent_temperature),
      vitr: Math.round(c.wind_speed_10m),
      ...popisPocasi(c.weather_code),
    },
    dny: budouci.map((i) => ({
      datum: d.time[i],
      max: Math.round(d.temperature_2m_max[i]),
      min: Math.round(d.temperature_2m_min[i]),
      srazky: mm(d.precipitation_sum[i]),
      pravdepodobnostSrazek: d.precipitation_probability_max[i] ?? null,
      ...popisPocasi(d.weather_code[i]),
    })),
    minule: minule.map((i) => ({
      datum: d.time[i],
      srazky: mm(d.precipitation_sum[i]),
      vypar: d.et0_fao_evapotranspiration?.[i] != null ? mm(d.et0_fao_evapotranspiration[i]) : null,
    })),
    hodiny,
    vychodSlunce: d.sunrise[iDnes]?.slice(11, 16) ?? '',
    zapadSlunce: d.sunset[iDnes]?.slice(11, 16) ?? '',
  };
}

const DNY = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];

// „Dnes“, jinak zkratka dne v týdnu
export function zkratkaDne(datum: string, dnes: string): string {
  if (datum === dnes) return 'Dnes';
  const [rok, mesic, den] = datum.split('-').map(Number);
  return DNY[new Date(rok, mesic - 1, den).getDay()];
}

const DNY_VE = ['v neděli', 'v pondělí', 'v úterý', 've středu', 've čtvrtek', 'v pátek', 'v sobotu'];

// „dnes“, „zítra“, „ve čtvrtek“ - do věty o mrazu
export function kdy(datum: string, dnes: string): string {
  if (datum === dnes) return 'dnes';
  const [rok, mesic, den] = datum.split('-').map(Number);
  const d = new Date(rok, mesic - 1, den);
  const zitra = new Date(Number(dnes.slice(0, 4)), Number(dnes.slice(5, 7)) - 1, Number(dnes.slice(8, 10)) + 1);
  if (d.getTime() === zitra.getTime()) return 'zítra';
  return DNY_VE[d.getDay()];
}

// typografické minus: -3 → „−3“
export function stupne(teplota: number): string {
  return String(teplota).replace('-', '−');
}

export interface Mraz {
  den: DenPredpovedi;
  teplota: number;
}

// nejsilnější mráz v předpovědi (minimum pod 0 °C), jinak null
export function najitMraz(dny: DenPredpovedi[]): Mraz | null {
  const mrazive = dny.filter((d) => d.min < 0);
  if (!mrazive.length) {
    return null;
  }
  const den = mrazive.reduce((nej, d) => (d.min < nej.min ? d : nej));
  return { den, teplota: den.min };
}
