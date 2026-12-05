import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';

import { environment } from '../../environments/environment';
import type { MapyCzOdpoved, MapyCzPolozka } from '../models/mapy-cz';
import type { Poloha } from '../models/sad';
import { textAdresy } from '../utils/adresa';

export const MAPY_CZ_URL = 'https://api.mapy.cz/v1';
const TIMEOUT_MS = 8000;
export type PodkladMapy = 'basic' | 'aerial';
// podmínky Mapy.cz chtějí na mapě jejich logo s odkazem
export const LOGO_MAPY_CZ = 'https://api.mapy.cz/img/api/logo.svg';

// kratší text by vracel celé Česko
export const HLEDAT_OD_ZNAKU = 3;

// nalezené místo pro našeptávač - text k zobrazení a jeho souřadnice
export interface NalezeneMisto {
  adresa: string;
  druh: string;
  poloha: Poloha;
}

@Injectable({
  providedIn: 'root',
})
export class MapyCzService {
  private readonly http = inject(HttpClient);
  private readonly apiKey = environment.mapyCz.apiKey;
  // stejné souřadnice se při úpravách sadu ptají opakovaně
  private readonly adresy = new Map<string, string | null>();

  // bez klíče se funkce s mapou a adresami jen schovají
  readonly maKlic = this.apiKey.length > 0;

  // dlaždice pro Leaflet: basic = běžná mapa, aerial = letecká (na sad je z ní vidět nejvíc)
  dlazdice(podklad: PodkladMapy): string {
    return `${MAPY_CZ_URL}/maptiles/${podklad}/256/{z}/{x}/{y}?apikey=${this.apiKey}`;
  }

  // „Nad Stráněmi 45“ → adresy a místa, která tomu odpovídají (nejvýš 5)
  async hledat(text: string): Promise<NalezeneMisto[]> {
    const dotaz = text.trim();
    if (!this.maKlic || dotaz.length < HLEDAT_OD_ZNAKU) {
      return [];
    }
    const params = new HttpParams({ fromObject: { query: dotaz, lang: 'cs', limit: 5, apikey: this.apiKey } });
    try {
      const odpoved = await firstValueFrom(
        this.http.get<MapyCzOdpoved>(`${MAPY_CZ_URL}/suggest`, { params }).pipe(timeout(TIMEOUT_MS)),
      );
      return odpoved.items.map(naMisto);
    } catch (error) {
      console.warn('Mapy.cz: hledání adresy selhalo.', error);
      return [];
    }
  }

  // GPS → „Nad Stráněmi 4511, Zlín“; null, když adresa není nebo API nejde
  async adresaZPolohy(poloha: Poloha): Promise<string | null> {
    if (!this.maKlic) {
      return null;
    }
    const klic = `${poloha.lat},${poloha.lng}`;
    if (this.adresy.has(klic)) {
      return this.adresy.get(klic)!;
    }

    const params = new HttpParams({
      fromObject: { lat: poloha.lat, lon: poloha.lng, lang: 'cs', apikey: this.apiKey },
    });
    try {
      const odpoved = await firstValueFrom(
        this.http.get<MapyCzOdpoved>(`${MAPY_CZ_URL}/rgeocode`, { params }).pipe(timeout(TIMEOUT_MS)),
      );
      const polozka = odpoved.items[0];
      const adresa = polozka ? textAdresy(polozka) : null;
      this.adresy.set(klic, adresa);
      return adresa;
    } catch (error) {
      // adresa je jen doplněk - bez ní se poloha uloží i tak
      console.warn('Mapy.cz: adresu se nepodařilo zjistit.', error);
      return null;
    }
  }
}

// souřadnice na 5 desetinných míst jako u GPS (poloha.service.ts)
function naMisto(polozka: MapyCzPolozka): NalezeneMisto {
  const zaokrouhlit = (n: number): number => Math.round(n * 100000) / 100000;
  return {
    adresa: textAdresy(polozka),
    druh: polozka.label,
    poloha: { lat: zaokrouhlit(polozka.position.lat), lng: zaokrouhlit(polozka.position.lon) },
  };
}
