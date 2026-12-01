import { Component } from '@angular/core';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

export const VERZE_APLIKACE = '0.3.0';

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
    IonTitle,
    IonToolbar,
  ],
})
export class OAplikaciPage {
  readonly verze = VERZE_APLIKACE;

  readonly autori = ['DaLuk', 'martan765'];

  readonly technologie = [
    'Ionic 9 + Angular 22 (standalone komponenty, signály)',
    'Capacitor 8 – Preferences, Haptics, Barcode Scanner, Geolocation',
    'HttpClient + Open-Meteo API – předpověď počasí',
    'qrcode – generování QR štítků',
    'Vitest a Playwright – testy',
  ];
}
