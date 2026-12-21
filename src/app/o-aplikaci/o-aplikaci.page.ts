import { Component, computed, inject, signal } from '@angular/core';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonDatetime,
  IonDatetimeButton,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonModal,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular';

import { NotifikaceService } from '../services/notifikace.service';
import { REZIMY_VZHLEDU, VzhledService } from '../services/vzhled.service';
import { formatDate } from '../utils/datum';

export const VERZE_APLIKACE = '1.0.0';

@Component({
  selector: 'app-o-aplikaci',
  templateUrl: 'o-aplikaci.page.html',
  styleUrls: ['o-aplikaci.page.scss'],
  imports: [
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonDatetime,
    IonDatetimeButton,
    IonHeader,
    IonItem,
    IonLabel,
    IonList,
    IonListHeader,
    IonModal,
    IonSegment,
    IonSegmentButton,
    IonTitle,
    IonToggle,
    IonToolbar,
  ],
})
export class OAplikaciPage {
  readonly vzhled = inject(VzhledService);
  readonly notifikace = inject(NotifikaceService);
  readonly chybaNotifikaci = signal<string | null>(null);
  // ion-datetime chce celé datum a čas, z „07:00“ uděláme dnešek v 7:00
  readonly hodnotaCasu = computed(() => `${formatDate(new Date())}T${this.notifikace.nastaveni().cas}:00`);
  readonly rezimy = REZIMY_VZHLEDU;
  readonly verze = VERZE_APLIKACE;

  readonly autori = ['Martin Hábl', 'Lukáš Šmach'];

  readonly technologie = [
    'Ionic 9 + Angular 22 (standalone komponenty, signály)',
    'Capacitor 8 - Preferences, Haptics, Barcode Scanner, Geolocation, Local Notifications',
    'Firebase - anonymní přihlášení a Cloud Firestore',
    'HttpClient + Open-Meteo API - předpověď počasí',
    'Mapy.com API + Leaflet - adresa a výběr místa sadu na mapě',
    'qrcode - generování QR štítků',
    'Vitest a Playwright - testy',
  ];

  async prepnoutSouhrn(event: CustomEvent<{ checked: boolean }>): Promise<void> {
    this.chybaNotifikaci.set(null);
    if (!event.detail.checked) {
      await this.notifikace.vypnout();
      return;
    }
    if (!(await this.notifikace.zapnout())) {
      // přepínač vrátíme, upozornění bez povolení stejně nepřijdou
      (event.target as HTMLIonToggleElement).checked = false;
      this.chybaNotifikaci.set(
        'Bez povolení upozornění nepřijdou. Povolte je v nastavení telefonu u aplikace Můj sad.',
      );
    }
  }

  async prepnoutLhuty(event: CustomEvent<{ checked: boolean }>): Promise<void> {
    await this.notifikace.nastavit({ lhuty: event.detail.checked });
  }

  async zmenitCas(event: CustomEvent<{ value?: string | string[] | null }>): Promise<void> {
    const hodnota = event.detail.value;
    const cas = typeof hodnota === 'string' ? hodnota.slice(11, 16) : '';
    if (cas) {
      await this.notifikace.nastavit({ cas });
    }
  }

  async povolit(): Promise<void> {
    if (!(await this.notifikace.zapnout())) {
      this.chybaNotifikaci.set('Povolte upozornění v nastavení telefonu: Aplikace → Můj sad → Oznámení.');
    }
  }

  async zmenitVzhled(event: CustomEvent<{ value?: string | number }>): Promise<void> {
    const rezim = this.rezimy.find((r) => r.hodnota === event.detail.value);
    if (rezim) {
      await this.vzhled.nastavit(rezim.hodnota);
    }
  }
}
