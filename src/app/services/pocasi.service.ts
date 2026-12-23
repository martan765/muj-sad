import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { TimeoutError, firstValueFrom, timeout } from 'rxjs';

import type { OpenMeteoOdpoved, Predpoved } from '../models/pocasi';
import type { Poloha } from '../models/sad';
import { prevestOdpoved } from '../utils/pocasi';

export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
const CACHE_MS = 30 * 60 * 1000;
const TIMEOUT_MS = 10000;

// chyba se zprávou pro uživatele
export class ChybaPocasi extends Error {}

@Injectable({
  providedIn: 'root',
})
export class PocasiService {
  private readonly http = inject(HttpClient);
  // předpověď podle polohy - sady se stejnou polohou se ptají jen jednou za 30 min
  private readonly cache = new Map<string, { nacteno: number; predpoved: Predpoved }>();

  async predpoved(poloha: Poloha): Promise<Predpoved> {
    const klic = klicPolohy(poloha);
    const ulozena = this.cache.get(klic);
    if (ulozena && Date.now() - ulozena.nacteno < CACHE_MS) {
      return ulozena.predpoved;
    }

    const params = new HttpParams({
      fromObject: {
        latitude: poloha.lat,
        longitude: poloha.lng,
        current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m',
        daily:
          'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset,et0_fao_evapotranspiration',
        hourly: 'temperature_2m,relative_humidity_2m,precipitation',
        timezone: 'Europe/Prague',
        // týden zpátky kvůli srážkám a strupovitosti
        past_days: 7,
        forecast_days: 7,
      },
    });

    let odpoved: OpenMeteoOdpoved;
    try {
      odpoved = await firstValueFrom(
        this.http.get<OpenMeteoOdpoved>(OPEN_METEO_URL, { params }).pipe(timeout(TIMEOUT_MS)),
      );
    } catch (error) {
      console.warn('Počasí: Open-Meteo se nepodařilo načíst.', error);
      throw new ChybaPocasi(zpravaChyby(error));
    }
    // do cache jde jen úspěšná odpověď, po chybě se příště zkusí API znovu
    const predpoved = prevestOdpoved(odpoved);
    this.cache.set(klic, { nacteno: Date.now(), predpoved });
    return predpoved;
  }
}

function zpravaChyby(error: unknown): string {
  if (error instanceof TimeoutError) {
    return 'Server s počasím neodpovídá. Zkuste to za chvíli.';
  }
  if (error instanceof HttpErrorResponse && error.status === 0) {
    return 'Jste bez připojení k internetu. Zkontrolujte síť.';
  }
  if (error instanceof HttpErrorResponse) {
    return `Služba počasí teď nefunguje (chyba ${error.status}).`;
  }
  return 'Počasí se nepodařilo načíst.';
}

// na 3 desetinná místa (~100 m), sady vedle sebe tak sdílí jednu předpověď
function klicPolohy(poloha: Poloha): string {
  return `${poloha.lat.toFixed(3)},${poloha.lng.toFixed(3)}`;
}
