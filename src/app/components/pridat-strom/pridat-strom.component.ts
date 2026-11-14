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

import type { DruhStromu, Strom } from '../../models/strom';
import { BEZNE_PODNOZE, DRUHY_STROMU } from '../../models/strom';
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
export class PridatStromComponent {
  private readonly modalController = inject(ModalController);

  readonly druhy = DRUHY_STROMU;
  readonly dnes = formatDate(new Date());

  readonly druh = signal<DruhStromu>('Jabloň');
  readonly datumVysadby = signal(this.dnes);

  private readonly odrudaCtrl = viewChild.required('odrudaCtrl', { read: NgModel });

  odruda = '';
  podnoz = '';
  poznamka = '';

  readonly navrhyPodnozi = computed(() => BEZNE_PODNOZE[this.druh()]);
  readonly stari = computed(() => popisStari(this.datumVysadby(), this.dnes));

  vybratDruh(druh: DruhStromu): void {
    this.druh.set(druh);
  }

  vybratPodnoz(podnoz: string): void {
    this.podnoz = this.podnoz === podnoz ? '' : podnoz;
  }

  onDatumChange(event: CustomEvent<{ value?: string | string[] | null }>): void {
    const value = event.detail.value;
    if (typeof value === 'string' && value) {
      this.datumVysadby.set(value.slice(0, 10));
    }
  }

  zrusit(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }

  ulozit(): Promise<boolean> | void {
    const odruda = this.odruda.trim();
    if (!odruda) {
      // Zobrazí chybovou hlášku u pole (Ionic ji ukáže pro ion-invalid + ion-touched).
      this.odruda = '';
      this.odrudaCtrl().control.markAsTouched();
      return;
    }

    const podnoz = this.podnoz.trim();
    const poznamka = this.poznamka.trim();

    const strom: Strom = {
      id: crypto.randomUUID(),
      druh: this.druh(),
      odruda,
      datumVysadby: this.datumVysadby(),
      ...(podnoz && { podnoz }),
      ...(poznamka && { poznamka }),
      createdAt: new Date().toISOString(),
    };

    return this.modalController.dismiss(strom, 'confirm');
  }

  constructor() {
    addIcons({ checkmark, close });
  }
}
