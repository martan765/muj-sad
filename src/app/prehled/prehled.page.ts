import type { OnInit } from '@angular/core';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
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
  locationOutline,
  medkitOutline,
  warningOutline,
  waterOutline,
} from 'ionicons/icons';

import { BezSaduComponent } from '../components/bez-sadu/bez-sadu.component';
import { HlavickaComponent } from '../components/hlavicka/hlavicka.component';
import { KostraKaretComponent } from '../components/kostra-karet/kostra-karet.component';
import { PocasiKartaComponent } from '../components/pocasi-karta/pocasi-karta.component';
import { PrazdnyStavComponent } from '../components/prazdny-stav/prazdny-stav.component';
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
import { ZaznamDialogyService } from '../services/zaznam-dialogy.service';
import { ZaznamService } from '../services/zaznam.service';
import { ceskeDatum, formatDate } from '../utils/datum';
import { popisyStromu } from '../utils/popis-stromu';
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
import {
  aktivniLhuty,
  hlavniJednotka,
  nejvicSklizne,
  popisMnozstvi,
  popisSouctu,
  sklizenPodleRoku,
} from '../utils/zaznamy';

export interface RadekSklizne {
  rok: number;
  // pruh v hlavní jednotce, 0-1 vůči nejlepšímu roku
  podil: number;
  popis: string;
}

@Component({
  selector: 'app-prehled',
  templateUrl: 'prehled.page.html',
  styleUrls: ['prehled.page.scss'],
  imports: [
    BezSaduComponent,
    HlavickaComponent,
    KostraKaretComponent,
    IonButton,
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
    PocasiKartaComponent,
    PrazdnyStavComponent,
    RouterLink,
  ],
})
export class PrehledPage implements OnInit {
  readonly sadService = inject(SadService);
  readonly stromService = inject(StromService);
  readonly ukolService = inject(UkolService);
  private readonly dialogy = inject(StromDialogyService);
  private readonly sadDialogy = inject(SadDialogyService);
  readonly zaznamService = inject(ZaznamService);
  private readonly zaznamDialogy = inject(ZaznamDialogyService);

  readonly barvyDruhu = BARVY_DRUHU;
  readonly ceskeDatum = ceskeDatum;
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

  private readonly zaznamy = this.zaznamService.zaznamyAktivnihoSadu;
  readonly lhuty = computed(() => aktivniLhuty(this.zaznamy(), this.dnes));
  // kvůli strupovitosti - po postřiku už není potřeba varovat
  readonly posledniPostrik = computed(
    () =>
      this.zaznamy()
        .filter((z) => z.typ === 'Postřik' && z.datum <= this.dnes)
        .map((z) => z.datum)
        .sort()
        .at(-1) ?? null,
  );
  readonly jednotkaSklizne = computed(() => hlavniJednotka(this.zaznamy()));
  readonly sklizen = computed<RadekSklizne[]>(() => {
    const jednotka = this.jednotkaSklizne();
    const roky = sklizenPodleRoku(this.zaznamy());
    const vHlavni = (r: (typeof roky)[number]): number => r.soucty.find((s) => s.jednotka === jednotka)?.mnozstvi ?? 0;
    const nejvic = Math.max(...roky.map(vHlavni), 0);
    return roky.map((r) => ({ rok: r.rok, podil: nejvic ? vHlavni(r) / nejvic : 0, popis: popisSouctu(r.soucty) }));
  });
  // nejlepší stromy v posledním roce, kdy se sklízelo
  readonly nejlepsiStromy = computed(() => {
    const jednotka = this.jednotkaSklizne();
    const rok = this.sklizen()[0]?.rok;
    if (!jednotka || !rok) {
      return { rok: null, stromy: [] };
    }
    const stromy = new Map(this.stromy().map((s) => [s.id, s]));
    return {
      rok,
      stromy: nejvicSklizne(this.zaznamy(), rok, jednotka)
        .filter((n) => stromy.has(n.stromId))
        .map((n) => ({
          strom: stromy.get(n.stromId)!,
          nazev: this.nazevStromu(n.stromId),
          popis: popisMnozstvi(n.mnozstvi, jednotka),
        })),
    };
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
      locationOutline,
      medkitOutline,
      warningOutline,
      waterOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await Promise.all([this.stromService.initialize(), this.ukolService.initialize(), this.zaznamService.initialize()]);
  }

  private readonly popisyStromu = computed(() => popisyStromu(this.stromy()));

  nazevStromu(stromId: string | undefined): string {
    return (stromId && this.popisyStromu().get(stromId)) || 'celý sad';
  }

  async zapsatSklizen(): Promise<void> {
    await this.zaznamDialogy.pridat({ typ: 'Sklizeň' });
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
