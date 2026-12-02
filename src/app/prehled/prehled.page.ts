import type { OnInit } from '@angular/core';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonSkeletonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  add,
  alertCircleOutline,
  basketOutline,
  createOutline,
  cutOutline,
  ellipsisHorizontalCircleOutline,
  flaskOutline,
  flowerOutline,
  informationCircleOutline,
  medkitOutline,
  waterOutline,
} from 'ionicons/icons';

import { BezSaduComponent } from '../components/bez-sadu/bez-sadu.component';
import { PocasiKartaComponent } from '../components/pocasi-karta/pocasi-karta.component';
import { PrazdnyStavComponent } from '../components/prazdny-stav/prazdny-stav.component';
import { UcetTlacitkoComponent } from '../components/ucet-tlacitko/ucet-tlacitko.component';
import { VyberSaduComponent } from '../components/vyber-sadu/vyber-sadu.component';
import { popisRozmeru } from '../models/sad';
import type { Strom } from '../models/strom';
import { BARVY_DRUHU } from '../models/strom';
import type { Ukol } from '../models/ukol';
import { VZHLED_TYPU } from '../models/ukol';
import { SadDialogyService } from '../services/sad-dialogy.service';
import { SadService } from '../services/sad.service';
import { StromDialogyService } from '../services/strom-dialogy.service';
import { StromService } from '../services/strom.service';
import { UkolService } from '../services/ukol.service';
import { ceskeDatum, formatDate } from '../utils/datum';
import {
  nejblizsiUkoly,
  nejstarsiStrom,
  popisLet,
  poctyPodleDruhu,
  poctyPodleStavu,
  prumerneStari,
  stariVLetech,
  stromyKPozornosti,
  vymera,
} from '../utils/statistiky';
import { popisTerminu } from '../utils/terminy';

@Component({
  selector: 'app-prehled',
  templateUrl: 'prehled.page.html',
  styleUrls: ['prehled.page.scss'],
  imports: [
    BezSaduComponent,
    IonButton,
    IonButtons,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonSkeletonText,
    IonTitle,
    IonToolbar,
    PocasiKartaComponent,
    PrazdnyStavComponent,
    RouterLink,
    UcetTlacitkoComponent,
    VyberSaduComponent,
  ],
})
export class PrehledPage implements OnInit {
  readonly sadService = inject(SadService);
  readonly stromService = inject(StromService);
  readonly ukolService = inject(UkolService);
  private readonly dialogy = inject(StromDialogyService);
  private readonly sadDialogy = inject(SadDialogyService);

  readonly barvyDruhu = BARVY_DRUHU;
  readonly dnes = formatDate(new Date());

  readonly sad = this.sadService.aktivniSad;
  readonly stromy = this.stromService.stromyAktivnihoSadu;

  readonly rozmery = computed(() => {
    const sad = this.sad();
    return sad ? popisRozmeru(sad) : '';
  });
  readonly vymera = computed(() => {
    const sad = this.sad();
    return sad ? vymera(sad).toLocaleString('cs-CZ') : '';
  });
  readonly nejblizsiUkoly = computed(() => nejblizsiUkoly(this.ukolService.ukolyAktivnihoSadu()));
  readonly druhy = computed(() => poctyPodleDruhu(this.stromy()));
  readonly stavy = computed(() => poctyPodleStavu(this.stromy()));
  readonly pozornost = computed(() => stromyKPozornosti(this.stromy()));
  readonly nejstarsi = computed(() => nejstarsiStrom(this.stromy()));
  readonly prumerneStari = computed(() => {
    const roky = prumerneStari(this.stromy(), this.dnes);
    return roky === null ? '' : popisLet(roky);
  });

  constructor() {
    addIcons({
      add,
      alertCircleOutline,
      basketOutline,
      createOutline,
      cutOutline,
      ellipsisHorizontalCircleOutline,
      flaskOutline,
      flowerOutline,
      informationCircleOutline,
      medkitOutline,
      waterOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await Promise.all([this.stromService.initialize(), this.ukolService.initialize()]);
  }

  ikonaUkolu(ukol: Ukol): string {
    return VZHLED_TYPU[ukol.typ].ikona;
  }

  termin(ukol: Ukol): string {
    return popisTerminu(ukol.termin, this.dnes);
  }

  pocetStromu(pocet: number): string {
    if (pocet === 1) return '1 strom';
    if (pocet >= 2 && pocet <= 4) return `${pocet} stromy`;
    return `${pocet} stromů`;
  }

  stariStromu(strom: Strom): string {
    return popisLet(stariVLetech(strom.datumVysadby, this.dnes));
  }

  datum(strom: Strom): string {
    return ceskeDatum(strom.datumVysadby);
  }

  otevritDetail(strom: Strom): Promise<void> {
    return this.dialogy.detail(strom);
  }

  async upravitSad(): Promise<void> {
    const sad = this.sad();
    if (sad) {
      await this.sadDialogy.upravit(sad);
    }
  }

  async pridatStrom(): Promise<void> {
    await this.dialogy.pridat();
  }
}
