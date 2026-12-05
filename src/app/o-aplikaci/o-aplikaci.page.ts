import { Component, inject } from '@angular/core';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { REZIMY_VZHLEDU, VzhledService } from '../services/vzhled.service';

export const VERZE_APLIKACE = '1.0.0';

@Component({
  selector: 'app-o-aplikaci',
  templateUrl: 'o-aplikaci.page.html',
  styleUrls: ['o-aplikaci.page.scss'],
  imports: [
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonItem,
    IonLabel,
    IonList,
    IonListHeader,
    IonSegment,
    IonSegmentButton,
    IonTitle,
    IonToolbar,
  ],
})
export class OAplikaciPage {
  readonly vzhled = inject(VzhledService);
  readonly rezimy = REZIMY_VZHLEDU;
  readonly verze = VERZE_APLIKACE;

  readonly autori = ['Martin Hábl', 'Lukáš Šmach'];

  readonly technologie = [
    'Ionic 9 + Angular 22 (standalone komponenty, signály)',
    'Capacitor 8 - Preferences, Haptics, Barcode Scanner, Geolocation',
    'Firebase - anonymní přihlášení a Cloud Firestore',
    'HttpClient + Open-Meteo API - předpověď počasí',
    'Mapy.com API + Leaflet - adresa a výběr místa sadu na mapě',
    'qrcode - generování QR štítků',
    'Vitest a Playwright - testy',
  ];

  async zmenitVzhled(event: CustomEvent<{ value?: string | number }>): Promise<void> {
    const rezim = this.rezimy.find((r) => r.hodnota === event.detail.value);
    if (rezim) {
      await this.vzhled.nastavit(rezim.hodnota);
    }
  }
}
