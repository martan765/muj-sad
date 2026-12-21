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
  IonSelect,
  IonSelectOption,
  IonTextarea,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  basketOutline,
  checkmark,
  close,
  cutOutline,
  ellipsisHorizontalCircleOutline,
  flaskOutline,
  flowerOutline,
  medkitOutline,
  waterOutline,
} from 'ionicons/icons';

import { LIMITY, TERMIN_MAX_LET } from '../../models/limity';
import type { Opakovani, TypUkolu, Ukol } from '../../models/ukol';
import { TYPY_UKOLU, VOLBY_OPAKOVANI, VZHLED_TYPU } from '../../models/ukol';
import { StromService } from '../../services/strom.service';
import { formatDate } from '../../utils/datum';
import { popisOpakovani, stejneOpakovani } from '../../utils/opakovani';
import { seznamStromu } from '../../utils/popis-stromu';

// název, který se předvyplní podle typu (u „Jiný“ si ho uživatel napíše sám)
function vychoziNazev(typ: TypUkolu): string {
  return typ === 'Jiný' ? '' : typ;
}

@Component({
  selector: 'app-ukol-formular',
  templateUrl: './ukol-formular.component.html',
  styleUrls: ['./ukol-formular.component.scss'],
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
    IonSelect,
    IonSelectOption,
    IonTextarea,
    IonTitle,
    IonToolbar,
  ],
})
export class UkolFormularComponent implements OnInit {
  private readonly modalController = inject(ModalController);
  private readonly stromService = inject(StromService);

  // předává se přes componentProps: úkol k úpravě, nebo předvyplněný strom
  ukol?: Ukol;
  stromId?: string;

  readonly typy = TYPY_UKOLU;
  readonly vzhled = VZHLED_TYPU;
  readonly dnes = formatDate(new Date());
  readonly limity = LIMITY;
  // stejné odrůdy dostanou polohu na mapě, ať jde poznat, o který strom jde
  readonly stromy = computed(() => seznamStromu(this.stromService.stromyAktivnihoSadu()));
  readonly volbyOpakovani = VOLBY_OPAKOVANI;
  readonly popisOpakovani = popisOpakovani;
  readonly stejneOpakovani = stejneOpakovani;
  readonly nejpozdejsiTermin = formatDate(new Date(new Date().setFullYear(new Date().getFullYear() + TERMIN_MAX_LET)));

  readonly typ = signal<TypUkolu>('Řez');
  readonly termin = signal(this.dnes);
  readonly upravuji = signal(false);
  readonly opakovani = signal<Opakovani | undefined>(undefined);

  private readonly nazevCtrl = viewChild.required('nazevCtrl', { read: NgModel });

  nazev = vychoziNazev('Řez');
  vybranyStrom = '';
  poznamka = '';

  constructor() {
    addIcons({
      basketOutline,
      checkmark,
      close,
      cutOutline,
      ellipsisHorizontalCircleOutline,
      flaskOutline,
      flowerOutline,
      medkitOutline,
      waterOutline,
    });
  }

  ngOnInit(): void {
    this.vybranyStrom = this.ukol?.stromId ?? this.stromId ?? '';
    if (!this.ukol) {
      return;
    }
    this.upravuji.set(true);
    this.typ.set(this.ukol.typ);
    this.termin.set(this.ukol.termin);
    this.opakovani.set(this.ukol.opakovani);
    this.nazev = this.ukol.nazev;
    this.poznamka = this.ukol.poznamka ?? '';
  }

  vybratTyp(typ: TypUkolu): void {
    // vlastní název nepřepisujeme, jen ten předvyplněný
    if (!this.nazev.trim() || this.nazev === vychoziNazev(this.typ())) {
      this.nazev = vychoziNazev(typ);
    }
    this.typ.set(typ);
  }

  onTerminChange(event: CustomEvent<{ value?: string | string[] | null }>): void {
    const termin = typeof event.detail.value === 'string' ? event.detail.value.slice(0, 10) : '';
    if (termin && termin <= this.nejpozdejsiTermin) {
      this.termin.set(termin);
    }
  }

  zrusit(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }

  ulozit(): Promise<boolean> | void {
    const nazev = this.nazev.trim();
    if (!nazev) {
      this.nazev = '';
      this.nazevCtrl().control.markAsTouched();
      return;
    }

    const poznamka = this.poznamka.trim();
    const stromId = this.vybranyStrom;
    const opakovani = this.opakovani();
    const ukol: Ukol = {
      id: this.ukol?.id ?? crypto.randomUUID(),
      sadId: this.ukol?.sadId ?? '',
      ...(stromId && { stromId }),
      typ: this.typ(),
      nazev,
      termin: this.termin(),
      ...(poznamka && { poznamka }),
      hotovo: this.ukol?.hotovo ?? false,
      ...(this.ukol?.hotovoDne && { hotovoDne: this.ukol.hotovoDne }),
      ...(opakovani && { opakovani }),
      ...(this.ukol?.navazujiciId && { navazujiciId: this.ukol.navazujiciId }),
      createdAt: this.ukol?.createdAt ?? new Date().toISOString(),
    };

    return this.modalController.dismiss(ukol, 'confirm');
  }
}
