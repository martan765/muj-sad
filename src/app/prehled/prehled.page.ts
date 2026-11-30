import type { OnInit } from '@angular/core';
import { Component, computed, inject } from '@angular/core';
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
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, alertCircleOutline, leafOutline } from 'ionicons/icons';

import { VyberSaduComponent } from '../components/vyber-sadu/vyber-sadu.component';
import type { Strom } from '../models/strom';
import { BARVY_DRUHU } from '../models/strom';
import { SadService } from '../services/sad.service';
import { StromDialogyService } from '../services/strom-dialogy.service';
import { StromService } from '../services/strom.service';
import { ceskeDatum, formatDate } from '../utils/datum';
import {
  nejstarsiStrom,
  popisLet,
  poctyPodleDruhu,
  poctyPodleStavu,
  prumerneStari,
  stariVLetech,
  stromyKPozornosti,
  vymera,
} from '../utils/statistiky';

@Component({
  selector: 'app-prehled',
  templateUrl: 'prehled.page.html',
  styleUrls: ['prehled.page.scss'],
  imports: [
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
    IonSpinner,
    IonTitle,
    IonToolbar,
    VyberSaduComponent,
  ],
})
export class PrehledPage implements OnInit {
  readonly sadService = inject(SadService);
  readonly stromService = inject(StromService);
  private readonly dialogy = inject(StromDialogyService);

  readonly barvyDruhu = BARVY_DRUHU;
  readonly dnes = formatDate(new Date());

  readonly sad = this.sadService.aktivniSad;
  readonly stromy = this.stromService.stromyAktivnihoSadu;

  readonly vymera = computed(() => {
    const sad = this.sad();
    return sad ? vymera(sad).toLocaleString('cs-CZ') : '';
  });
  readonly druhy = computed(() => poctyPodleDruhu(this.stromy()));
  readonly stavy = computed(() => poctyPodleStavu(this.stromy()));
  readonly pozornost = computed(() => stromyKPozornosti(this.stromy()));
  readonly nejstarsi = computed(() => nejstarsiStrom(this.stromy()));
  readonly prumerneStari = computed(() => {
    const roky = prumerneStari(this.stromy(), this.dnes);
    return roky === null ? '' : popisLet(roky);
  });

  constructor() {
    addIcons({ add, alertCircleOutline, leafOutline });
  }

  ngOnInit(): Promise<void> {
    return this.stromService.initialize();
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

  async pridatStrom(): Promise<void> {
    await this.dialogy.pridat();
  }
}
