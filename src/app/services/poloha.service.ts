import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';

import type { Poloha } from '../models/sad';

// chyba se zprávou, kterou jde rovnou ukázat uživateli
export class ChybaPolohy extends Error {}

@Injectable({
  providedIn: 'root',
})
export class PolohaService {
  async aktualniPoloha(): Promise<Poloha> {
    // v aplikaci se o oprávnění ptáme sami, na webu se zeptá prohlížeč
    if (Capacitor.isNativePlatform()) {
      let stav = await Geolocation.checkPermissions();
      if (stav.location !== 'granted') {
        stav = await Geolocation.requestPermissions({ permissions: ['location'] });
      }
      if (stav.location !== 'granted') {
        throw new ChybaPolohy('Aplikace nemá přístup k poloze. Povolte ho v nastavení telefonu.');
      }
    }

    try {
      const pozice = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 });
      return { lat: zaokrouhlit(pozice.coords.latitude), lng: zaokrouhlit(pozice.coords.longitude) };
    } catch (error) {
      console.warn('Polohu se nepodařilo zjistit.', error);
      throw new ChybaPolohy(zpravaChyby(error));
    }
  }
}

// na 5 desetinných míst (asi metr) - víc pro sad není potřeba
function zaokrouhlit(stupne: number): number {
  return Math.round(stupne * 100000) / 100000;
}

// web vrací GeolocationPositionError s kódem, nativní plugin text zprávy
function zpravaChyby(error: unknown): string {
  const { code, message } = (error ?? {}) as { code?: number | string; message?: string };
  const text = String(message ?? '').toLowerCase();

  if (code === 1 || text.includes('denied') || text.includes('permission')) {
    return 'Přístup k poloze byl odmítnut. Povolte ho a zkuste to znovu.';
  }
  if (code === 3 || text.includes('timeout') || text.includes('time out')) {
    return 'Poloha se nenašla včas. Zkuste to venku nebo za chvíli znovu.';
  }
  return 'Polohu se nepodařilo zjistit. Zkontrolujte, že máte zapnutou polohu.';
}
