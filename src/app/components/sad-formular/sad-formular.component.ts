import type { OnInit } from '@angular/core';
import { Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule, NgModel } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonInput,
  IonTextarea,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, checkmark, close, remove } from 'ionicons/icons';

import type { Sad } from '../../models/sad';
import { ROZMER_SADU, VYCHOZI_ROZMERY_SADU, jePlatnyRozmer } from '../../models/sad';

@Component({
  selector: 'app-sad-formular',
  templateUrl: './sad-formular.component.html',
  styleUrls: ['./sad-formular.component.scss'],
  imports: [
    FormsModule,
    IonButton,
    IonButtons,
    IonContent,
    IonFooter,
    IonHeader,
    IonIcon,
    IonInput,
    IonTextarea,
    IonTitle,
    IonToolbar,
  ],
})
export class SadFormularComponent implements OnInit {
  private readonly modalController = inject(ModalController);

  // předává se přes componentProps, když se sad upravuje
  sad?: Sad;

  readonly rozmer = ROZMER_SADU;
  readonly upravuji = signal(false);

  private readonly nazevCtrl = viewChild.required('nazevCtrl', { read: NgModel });
  private readonly sirkaCtrl = viewChild.required('sirkaCtrl', { read: NgModel });
  private readonly vyskaCtrl = viewChild.required('vyskaCtrl', { read: NgModel });

  nazev = '';
  sirka: number | null = VYCHOZI_ROZMERY_SADU.sirka;
  vyska: number | null = VYCHOZI_ROZMERY_SADU.vyska;
  poznamka = '';

  constructor() {
    addIcons({ add, checkmark, close, remove });
  }

  ngOnInit(): void {
    if (!this.sad) {
      return;
    }
    this.upravuji.set(true);
    this.nazev = this.sad.nazev;
    this.sirka = this.sad.sirka;
    this.vyska = this.sad.vyska;
    this.poznamka = this.sad.poznamka ?? '';
  }

  // tlačítka − a + u rozměru, po celých metrech
  zmenit(pole: 'sirka' | 'vyska', krok: number): void {
    const nove = Math.round(Number(this[pole] ?? 0) + krok);
    this[pole] = Math.min(Math.max(nove, ROZMER_SADU.min), ROZMER_SADU.max);
  }

  zrusit(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }

  ulozit(): Promise<boolean> | void {
    const nazev = this.nazev.trim();
    const sirka = Number(this.sirka);
    const vyska = Number(this.vyska);
    let chyba = false;

    if (!nazev) {
      this.nazev = '';
      this.nazevCtrl().control.markAsTouched();
      chyba = true;
    }
    // rozsah hlídáme ručně, Angular validátory min/max na ion-input nefungují
    for (const [hodnota, ctrl] of [
      [this.sirka, this.sirkaCtrl()],
      [this.vyska, this.vyskaCtrl()],
    ] as const) {
      if (hodnota === null || !jePlatnyRozmer(Number(hodnota))) {
        ctrl.control.setErrors({ rozsah: true });
        ctrl.control.markAsTouched();
        chyba = true;
      }
    }
    if (chyba) {
      return;
    }

    const poznamka = this.poznamka.trim();
    const sad: Sad = {
      id: this.sad?.id ?? crypto.randomUUID(),
      nazev,
      sirka,
      vyska,
      ...(poznamka && { poznamka }),
      createdAt: this.sad?.createdAt ?? new Date().toISOString(),
    };

    return this.modalController.dismiss(sad, 'confirm');
  }
}
