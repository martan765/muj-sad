import type { OnInit } from '@angular/core';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import type { NgModel } from '@angular/forms';
import { FormsModule } from '@angular/forms';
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
  trashOutline,
  waterOutline,
} from 'ionicons/icons';

import { LIMITY, MNOZSTVI_MAX, OCHRANNA_LHUTA_MAX } from '../../models/limity';
import { VZHLED_TYPU } from '../../models/ukol';
import type { JednotkaSklizne, TypZaznamu, Zaznam } from '../../models/zaznam';
import { JEDNOTKY_SKLIZNE, TYPY_ZAZNAMU } from '../../models/zaznam';
import { StromService } from '../../services/strom.service';
import { ZaznamService } from '../../services/zaznam.service';
import { ceskeDatum, formatDate, pridatDny } from '../../utils/datum';
import { seznamStromu } from '../../utils/popis-stromu';
import { posledniJednotka, pouzitePripravky } from '../../utils/zaznamy';

// „12,5“ i „12.5“ → 12.5; prázdné → null; nesmysl → NaN
export function precistCislo(hodnota: unknown): number | null {
  if (hodnota === null || hodnota === undefined) return null;
  const text = String(hodnota).trim().replace(',', '.');
  return text === '' ? null : Number(text);
}

export type VysledekFormulareZaznamu = 'confirm' | 'smazat' | 'preskocit';

@Component({
  selector: 'app-zaznam-formular',
  templateUrl: './zaznam-formular.component.html',
  styleUrls: ['./zaznam-formular.component.scss'],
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
export class ZaznamFormularComponent implements OnInit {
  private readonly modalController = inject(ModalController);
  private readonly stromService = inject(StromService);
  private readonly zaznamService = inject(ZaznamService);

  // přes componentProps: záznam k úpravě, nebo předvyplněné hodnoty nového
  zaznam?: Zaznam;
  vychozi?: Partial<Zaznam>;
  // otevřeno po odškrtnutí úkolu - místo zrušení je „Přeskočit“ (záznam se uloží bez podrobností)
  zUkolu = false;

  readonly typy = TYPY_ZAZNAMU;
  readonly vzhled = VZHLED_TYPU;
  readonly jednotky = JEDNOTKY_SKLIZNE;
  readonly limity = LIMITY;
  // stejné odrůdy dostanou polohu na mapě, ať jde poznat, o který strom jde
  readonly stromy = computed(() => seznamStromu(this.stromService.stromyAktivnihoSadu()));
  readonly mnozstviMax = MNOZSTVI_MAX;
  readonly lhutaMax = OCHRANNA_LHUTA_MAX;
  readonly dnes = formatDate(new Date());

  readonly typ = signal<TypZaznamu>('Sklizeň');
  readonly datum = signal(this.dnes);
  readonly jednotka = signal<JednotkaSklizne>('kg');
  readonly ochrannaLhuta = signal<string | number | null>(null);
  readonly upravuji = signal(false);

  // přípravky použité dřív - klepnutím se doplní i dávka a lhůta
  readonly pripravky = computed(() => pouzitePripravky(this.zaznamService.zaznamy()));

  readonly sklizetOd = computed(() => {
    const lhuta = precistCislo(this.ochrannaLhuta());
    if (this.typ() !== 'Postřik' || lhuta === null || !Number.isInteger(lhuta) || lhuta < 1) {
      return null;
    }
    return lhuta <= OCHRANNA_LHUTA_MAX ? ceskeDatum(pridatDny(this.datum(), lhuta)) : null;
  });

  private readonly mnozstviCtrl = viewChild<NgModel>('mnozstviCtrl');
  private readonly lhutaCtrl = viewChild<NgModel>('lhutaCtrl');

  vybranyStrom = '';
  poznamka = '';
  mnozstvi: string | number | null = null;
  pripravek = '';
  davka = '';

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
      trashOutline,
      waterOutline,
    });
  }

  get titulek(): string {
    if (this.upravuji()) return 'Upravit záznam';
    if (this.zUkolu) return 'Doplnit podrobnosti';
    return 'Nový záznam';
  }

  ngOnInit(): void {
    const z = this.zaznam ?? this.vychozi ?? {};
    this.upravuji.set(!!this.zaznam);
    this.typ.set(z.typ ?? vychoziTyp(this.dnes));
    this.datum.set(z.datum ?? this.dnes);
    this.vybranyStrom = z.stromId ?? '';
    this.poznamka = z.poznamka ?? '';
    this.mnozstvi = z.mnozstvi ?? null;
    this.jednotka.set(z.jednotka ?? posledniJednotka(this.zaznamService.zaznamy()));
    this.pripravek = z.pripravek ?? '';
    this.davka = z.davka ?? '';
    this.ochrannaLhuta.set(z.ochrannaLhuta ?? null);
  }

  onDatumChange(event: CustomEvent<{ value?: string | string[] | null }>): void {
    const datum = typeof event.detail.value === 'string' ? event.detail.value.slice(0, 10) : '';
    // záznam je o tom, co se stalo - budoucnost nedává smysl
    if (datum && datum <= this.dnes) {
      this.datum.set(datum);
    }
  }

  vybratPripravek(zdroj: Zaznam): void {
    this.pripravek = zdroj.pripravek ?? '';
    this.davka = zdroj.davka ?? this.davka;
    this.ochrannaLhuta.set(zdroj.ochrannaLhuta ?? this.ochrannaLhuta());
  }

  zrusit(): Promise<boolean> {
    return this.modalController.dismiss(null, this.zUkolu ? 'preskocit' : 'cancel');
  }

  smazat(): Promise<boolean> {
    return this.modalController.dismiss(this.zaznam, 'smazat');
  }

  ulozit(): Promise<boolean> | void {
    const typ = this.typ();
    const sklizen = typ === 'Sklizeň';
    const postrik = typ === 'Postřik';
    const mnozstvi = sklizen ? precistCislo(this.mnozstvi) : null;
    const lhuta = postrik ? precistCislo(this.ochrannaLhuta()) : null;
    let chyba = false;

    // rozsah hlídáme ručně, Angular validátory min/max na ion-input nefungují
    if (mnozstvi !== null && !(mnozstvi > 0 && mnozstvi <= MNOZSTVI_MAX)) {
      this.oznacitChybu(this.mnozstviCtrl());
      chyba = true;
    }
    if (lhuta !== null && !(Number.isInteger(lhuta) && lhuta >= 0 && lhuta <= OCHRANNA_LHUTA_MAX)) {
      this.oznacitChybu(this.lhutaCtrl());
      chyba = true;
    }
    if (chyba) {
      return;
    }

    const poznamka = this.poznamka.trim();
    const pripravek = postrik ? this.pripravek.trim() : '';
    const davka = postrik ? this.davka.trim() : '';
    const stromId = this.vybranyStrom;
    const puvodni = this.zaznam ?? this.vychozi;
    const zaznam: Zaznam = {
      id: this.zaznam?.id ?? crypto.randomUUID(),
      sadId: puvodni?.sadId ?? '',
      ...(stromId && { stromId }),
      typ,
      datum: this.datum(),
      ...(poznamka && { poznamka }),
      ...(mnozstvi !== null && { mnozstvi: Math.round(mnozstvi * 100) / 100, jednotka: this.jednotka() }),
      ...(pripravek && { pripravek }),
      ...(davka && { davka }),
      ...(lhuta !== null && lhuta > 0 && { ochrannaLhuta: lhuta }),
      ...(puvodni?.ukolId && { ukolId: puvodni.ukolId }),
      createdAt: this.zaznam?.createdAt ?? new Date().toISOString(),
    };

    return this.modalController.dismiss(zaznam, 'confirm');
  }

  private oznacitChybu(ctrl: NgModel | undefined): void {
    ctrl?.control.setErrors({ rozsah: true });
    ctrl?.control.markAsTouched();
  }
}

// v létě a na podzim se nejčastěji zapisuje sklizeň, jinak řez
function vychoziTyp(dnes: string): TypZaznamu {
  const mesic = Number(dnes.slice(5, 7));
  return mesic >= 6 && mesic <= 10 ? 'Sklizeň' : 'Řez';
}
