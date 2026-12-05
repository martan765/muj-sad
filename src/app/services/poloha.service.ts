import { Injectable } from '@angular/core';
import { Geolocation } from '@capacitor/geolocation';

import type { Poloha } from '../models/sad';

// chyba se zprávou, kterou jde rovnou ukázat uživateli
export class ChybaPolohy extends Error {}

@Injectable({
  providedIn: 'root',
})
export class PolohaService {
  // o oprávnění se nativně postará getCurrentPosition sám a při vypnuté poloze
  // nabídne systémový dialog na zapnutí, checkPermissions by tu jen spadl
  async aktualniPoloha(): Promise<Poloha> {
    try {
      const pozice = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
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

// web vrací GeolocationPositionError s číselným kódem, Android kódy OS-PLUG-GLOC-xxxx
function zpravaChyby(error: unknown): string {
  const { code, message } = (error ?? {}) as { code?: number | string; message?: string };
  const text = String(message ?? '').toLowerCase();

  if (code === 1 || code === 'OS-PLUG-GLOC-0003') {
    return 'Aplikace nemá přístup k poloze. Povolte ho v nastavení telefonu (Aplikace → Můj sad → Oprávnění).';
  }
  if (code === 'OS-PLUG-GLOC-0007' || code === 'OS-PLUG-GLOC-0009' || code === 'OS-PLUG-GLOC-0017') {
    return 'Poloha v telefonu je vypnutá. Zapněte ji a zkuste to znovu.';
  }
  if (code === 3 || code === 'OS-PLUG-GLOC-0010' || text.includes('timeout')) {
    return 'Poloha se nenašla včas. Zkuste to venku nebo za chvíli znovu.';
  }
  return 'Polohu se nepodařilo zjistit. Zkontrolujte, že máte zapnutou polohu.';
}
