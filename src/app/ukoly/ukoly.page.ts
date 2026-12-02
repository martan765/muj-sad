import { NgTemplateOutlet } from '@angular/common';
import type { OnInit } from '@angular/core';
import { Component, computed, inject, signal } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonListHeader,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  add,
  basketOutline,
  checkmarkCircle,
  cutOutline,
  ellipseOutline,
  ellipsisHorizontalCircleOutline,
  flaskOutline,
  flowerOutline,
  medkitOutline,
  trash,
  waterOutline,
} from 'ionicons/icons';

import { BezSaduComponent } from '../components/bez-sadu/bez-sadu.component';
import { KostraSeznamuComponent } from '../components/kostra-seznamu/kostra-seznamu.component';
import { PrazdnyStavComponent } from '../components/prazdny-stav/prazdny-stav.component';
import { UcetTlacitkoComponent } from '../components/ucet-tlacitko/ucet-tlacitko.component';
import { VyberSaduComponent } from '../components/vyber-sadu/vyber-sadu.component';
import type { Ukol } from '../models/ukol';
import { VZHLED_TYPU } from '../models/ukol';
import { SadService } from '../services/sad.service';
import { StromService } from '../services/strom.service';
import { UkolDialogyService } from '../services/ukol-dialogy.service';
import { UkolService } from '../services/ukol.service';
import { ceskeDatum, formatDate } from '../utils/datum';
import { popisTerminu, rozdelitPodleTerminu } from '../utils/terminy';

type Zalozka = 'nadchazejici' | 'hotove';

@Component({
  selector: 'app-ukoly',
  templateUrl: 'ukoly.page.html',
  styleUrls: ['ukoly.page.scss'],
  imports: [
    BezSaduComponent,
    NgTemplateOutlet,
    IonButton,
    IonButtons,
    IonContent,
    IonFab,
    IonFabButton,
    IonHeader,
    IonIcon,
    IonItem,
    IonItemOption,
    IonItemOptions,
    IonItemSliding,
    IonLabel,
    IonList,
    IonListHeader,
    IonSegment,
    IonSegmentButton,
    IonTitle,
    IonToolbar,
    UcetTlacitkoComponent,
    KostraSeznamuComponent,
    PrazdnyStavComponent,
    VyberSaduComponent,
  ],
})
export class UkolyPage implements OnInit {
  readonly ukolService = inject(UkolService);
  readonly sadService = inject(SadService);
  private readonly stromService = inject(StromService);
  private readonly dialogy = inject(UkolDialogyService);

  readonly dnes = formatDate(new Date());
  readonly zalozka = signal<Zalozka>('nadchazejici');

  readonly skupiny = computed(() => rozdelitPodleTerminu(this.ukolService.ukolyAktivnihoSadu(), this.dnes));

  // naposledy dokončené nahoře
  readonly hotove = computed(() =>
    this.ukolService
      .ukolyAktivnihoSadu()
      .filter((ukol) => ukol.hotovo)
      .sort((a, b) => (b.hotovoDne ?? '').localeCompare(a.hotovoDne ?? '') || b.termin.localeCompare(a.termin)),
  );

  private readonly nazvyStromu = computed(
    () => new Map(this.stromService.stromy().map((strom) => [strom.id, `${strom.druh} ${strom.odruda}`])),
  );

  constructor() {
    addIcons({
      add,
      basketOutline,
      checkmarkCircle,
      cutOutline,
      ellipseOutline,
      ellipsisHorizontalCircleOutline,
      flaskOutline,
      flowerOutline,
      medkitOutline,
      trash,
      waterOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await Promise.all([this.ukolService.initialize(), this.stromService.initialize()]);
  }

  onZalozka(event: CustomEvent<{ value?: string | number }>): void {
    this.zalozka.set(event.detail.value === 'hotove' ? 'hotove' : 'nadchazejici');
  }

  nazevStromu(ukol: Ukol): string {
    return (ukol.stromId && this.nazvyStromu().get(ukol.stromId)) || 'Celý sad';
  }

  vzhledTypu(ukol: Ukol): { ikona: string; barva: string } {
    return VZHLED_TYPU[ukol.typ];
  }

  termin(ukol: Ukol): string {
    return popisTerminu(ukol.termin, this.dnes);
  }

  hotovoDne(ukol: Ukol): string {
    return ukol.hotovoDne ? ceskeDatum(ukol.hotovoDne) : '';
  }

  prepnout(event: Event, ukol: Ukol): Promise<void> {
    // klepnutí na kroužek nemá otevřít úkol
    event.stopPropagation();
    return this.dialogy.prepnoutHotovo(ukol);
  }

  async pridat(): Promise<void> {
    await this.dialogy.pridat();
  }

  async upravit(ukol: Ukol): Promise<void> {
    await this.dialogy.upravit(ukol);
  }

  async smazat(ukol: Ukol, sliding: IonItemSliding): Promise<void> {
    await sliding.close();
    await this.dialogy.smazat(ukol);
  }
}
