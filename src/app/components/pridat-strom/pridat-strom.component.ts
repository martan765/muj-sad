import type { OnInit } from '@angular/core';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule, NgModel } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonDatetime,
  IonDatetimeButton,
  IonFooter,
  IonHeader,
  IonIcon,
  IonInput,
  IonModal,
  IonRippleEffect,
  IonTextarea,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmark, close } from 'ionicons/icons';

import { LIMITY } from '../../models/limity';
import type { DruhStromu, Pozice, StavStromu, Strom } from '../../models/strom';
import { BARVY_STAVU, BEZNE_PODNOZE, DRUHY_STROMU, STAVY_STROMU } from '../../models/strom';
import { formatDate, popisStari } from '../../utils/datum';

@Component({
  selector: 'app-pridat-strom',
  templateUrl: './pridat-strom.component.html',
  styleUrls: ['./pridat-strom.component.scss'],
  imports: [
    FormsModule,
    IonButton,
    IonButtons,
    IonContent,
    IonDatetime,
    IonDatetimeButton,
    IonFooter,
    IonHeader,
    IonIcon,
    IonInput,
    IonModal,
    IonRippleEffect,
    IonTextarea,
    IonTitle,
    IonToolbar,
  ],
})
export class PridatStromComponent implements OnInit {
  private readonly modalController = inject(ModalController);

  /** Předává ModalController přes componentProps: strom k úpravě (jinak se vytváří nový). */
  strom?: Strom;
  /** Předává ModalController přes componentProps: kam na mapě nový strom patří. */
  pozice?: Pozice;

  readonly druhy = DRUHY_STROMU;
  readonly stavy = STAVY_STROMU;
  readonly barvyStavu = BARVY_STAVU;
  readonly dnes = formatDate(new Date());
  readonly limity = LIMITY;
  // starší stromy než tohle v sadu nečekáme, kalendář dál nepustí
  readonly nejstarsiVysadba = '1950-01-01';

  readonly druh = signal<DruhStromu>('Jabloň');
  readonly stav = signal<StavStromu>('Zdravý');
  readonly datumVysadby = signal(this.dnes);
  readonly upravuji = signal(false);

  private readonly odrudaCtrl = viewChild.required('odrudaCtrl', { read: NgModel });

  odruda = '';
  nazev = '';
  podnoz = '';
  poznamka = '';

  readonly navrhyPodnozi = computed(() => BEZNE_PODNOZE[this.druh()]);
  get cislo(): number | undefined {
    return this.strom?.cislo;
  }

  readonly stari = computed(() => popisStari(this.datumVysadby(), this.dnes));

  constructor() {
    addIcons({ checkmark, close });
  }

  ngOnInit(): void {
    if (!this.strom) {
      return;
    }
    this.upravuji.set(true);
    this.druh.set(this.strom.druh);
    this.stav.set(this.strom.stav ?? 'Zdravý');
    this.datumVysadby.set(this.strom.datumVysadby);
    this.odruda = this.strom.odruda;
    this.nazev = this.strom.nazev ?? '';
    this.podnoz = this.strom.podnoz ?? '';
    this.poznamka = this.strom.poznamka ?? '';
  }

  vybratDruh(druh: DruhStromu): void {
    this.druh.set(druh);
  }

  vybratStav(stav: StavStromu): void {
    this.stav.set(stav);
  }

  vybratPodnoz(podnoz: string): void {
    this.podnoz = this.podnoz === podnoz ? '' : podnoz;
  }

  onDatumChange(event: CustomEvent<{ value?: string | string[] | null }>): void {
    const value = event.detail.value;
    const datum = typeof value === 'string' ? value.slice(0, 10) : '';
    // vysazeno nejde v budoucnu ani před rokem 1950 (YYYY-MM-DD jde porovnat jako text)
    if (datum && datum <= this.dnes && datum >= this.nejstarsiVysadba) {
      this.datumVysadby.set(datum);
    }
  }

  zrusit(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }

  ulozit(): Promise<boolean> | void {
    const odruda = this.odruda.trim();
    if (!odruda) {
      // chybu u pole Ionic ukáže, až je pole ion-invalid a ion-touched
      this.odruda = '';
      this.odrudaCtrl().control.markAsTouched();
      return;
    }

    const nazev = this.nazev.trim();
    const podnoz = this.podnoz.trim();
    const poznamka = this.poznamka.trim();
    const pozice = this.strom?.pozice ?? this.pozice;

    const strom: Strom = {
      id: this.strom?.id ?? crypto.randomUUID(),
      sadId: this.strom?.sadId ?? '',
      druh: this.druh(),
      odruda,
      ...(nazev && { nazev }),
      ...(this.strom?.cislo && { cislo: this.strom.cislo }),
      datumVysadby: this.datumVysadby(),
      stav: this.stav(),
      ...(podnoz && { podnoz }),
      ...(poznamka && { poznamka }),
      ...(pozice && { pozice }),
      createdAt: this.strom?.createdAt ?? new Date().toISOString(),
    };

    return this.modalController.dismiss(strom, 'confirm');
  }
}
