import type { OnInit } from '@angular/core';
import { Component, computed, inject, signal } from '@angular/core';
import { IonButton, IonContent, IonIcon, ModalController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  add,
  basketOutline,
  checkmarkCircle,
  createOutline,
  cutOutline,
  ellipseOutline,
  ellipsisHorizontalCircleOutline,
  flaskOutline,
  flowerOutline,
  leafOutline,
  medkitOutline,
  trashOutline,
  warningOutline,
  waterOutline,
} from 'ionicons/icons';
import QRCode from 'qrcode';

import type { Strom } from '../../models/strom';
import { BARVY_DRUHU, BARVY_STAVU } from '../../models/strom';
import type { Ukol } from '../../models/ukol';
import { VZHLED_TYPU } from '../../models/ukol';
import type { Zaznam } from '../../models/zaznam';
import { UkolDialogyService } from '../../services/ukol-dialogy.service';
import { UkolService } from '../../services/ukol.service';
import { ZaznamDialogyService } from '../../services/zaznam-dialogy.service';
import { ZaznamService } from '../../services/zaznam.service';
import { ceskeDatum, formatDate, popisStari } from '../../utils/datum';
import { qrObsahStromu } from '../../utils/qr';
import { popisTerminu } from '../../utils/terminy';
import { denikStromu, lhutaStromu, popisSouctu, shrnutiZaznamu, sklizenPodleRoku } from '../../utils/zaznamy';

// kolik záznamů deníku je vidět, než se klepne na „Zobrazit vše“
const ZAZNAMU_NA_ZACATKU = 5;

export type AkceDetailu = 'upravit' | 'smazat';

@Component({
  selector: 'app-strom-detail',
  templateUrl: './strom-detail.component.html',
  styleUrls: ['./strom-detail.component.scss'],
  imports: [IonButton, IonContent, IonIcon],
})
export class StromDetailComponent implements OnInit {
  private readonly modalController = inject(ModalController);
  private readonly ukolService = inject(UkolService);
  private readonly ukolDialogy = inject(UkolDialogyService);
  private readonly zaznamService = inject(ZaznamService);
  private readonly zaznamDialogy = inject(ZaznamDialogyService);

  /** Předává ModalController přes componentProps. */
  strom!: Strom;

  readonly barvyDruhu = BARVY_DRUHU;
  readonly barvyStavu = BARVY_STAVU;
  readonly qrObrazek = signal<string | null>(null);
  readonly dnes = formatDate(new Date());

  // nehotové úkoly tohoto stromu, nejbližší termín první
  readonly otevreneUkoly = computed(() =>
    this.ukolService
      .ukoly()
      .filter((ukol) => ukol.stromId === this.strom.id && !ukol.hotovo)
      .sort((a, b) => a.termin.localeCompare(b.termin)),
  );

  readonly denik = computed(() => denikStromu(this.zaznamService.zaznamy(), this.strom));
  readonly celyDenik = signal(false);
  readonly zobrazeneZaznamy = computed(() =>
    this.celyDenik() ? this.denik() : this.denik().slice(0, ZAZNAMU_NA_ZACATKU),
  );
  readonly skrytoZaznamu = computed(() => this.denik().length - this.zobrazeneZaznamy().length);
  readonly lhuta = computed(() => lhutaStromu(this.zaznamService.zaznamy(), this.strom, this.dnes));
  // sklizeň tohoto stromu po letech (nejvýš 3 poslední)
  readonly sklizen = computed(() =>
    sklizenPodleRoku(
      this.zaznamService.zaznamy().filter((z) => z.stromId === this.strom.id),
      3,
    ),
  );
  readonly popisSouctu = popisSouctu;
  readonly ceskeDatum = ceskeDatum;

  constructor() {
    // ikony typů úkolů do sekce Úkoly
    addIcons({
      add,
      basketOutline,
      checkmarkCircle,
      createOutline,
      cutOutline,
      ellipseOutline,
      ellipsisHorizontalCircleOutline,
      flaskOutline,
      flowerOutline,
      leafOutline,
      medkitOutline,
      trashOutline,
      warningOutline,
      waterOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    void this.ukolService.initialize();
    void this.zaznamService.initialize();
    try {
      this.qrObrazek.set(await QRCode.toDataURL(qrObsahStromu(this.strom.id), { margin: 1, width: 240 }));
    } catch (error) {
      console.error('QR kód se nepodařilo vytvořit.', error);
    }
  }

  get stav(): NonNullable<Strom['stav']> {
    return this.strom.stav ?? 'Zdravý';
  }

  get datum(): string {
    const [rok, mesic, den] = this.strom.datumVysadby.split('-').map(Number);
    return `${den}. ${mesic}. ${rok}`;
  }

  get stari(): string {
    return popisStari(this.strom.datumVysadby, formatDate(new Date()));
  }

  get umisteni(): string {
    const p = this.strom.pozice;
    return p ? `${p.x.toFixed(1).replace('.', ',')} m × ${p.y.toFixed(1).replace('.', ',')} m` : 'Zatím neumístěn';
  }

  ikonaUkolu(ukol: Ukol): string {
    return VZHLED_TYPU[ukol.typ].ikona;
  }

  termin(ukol: Ukol): string {
    return popisTerminu(ukol.termin, this.dnes);
  }

  pridatUkol(): Promise<Ukol | null> {
    return this.ukolDialogy.pridat(this.strom.id);
  }

  upravitUkol(ukol: Ukol): Promise<Ukol | null> {
    return this.ukolDialogy.upravit(ukol);
  }

  odskrtnout(ukol: Ukol): Promise<void> {
    return this.ukolDialogy.prepnoutHotovo(ukol);
  }

  vzhledZaznamu(zaznam: Zaznam): { ikona: string; barva: string } {
    return VZHLED_TYPU[zaznam.typ];
  }

  popisZaznamu(zaznam: Zaznam): string {
    return shrnutiZaznamu(zaznam);
  }

  zapsat(): Promise<Zaznam | null> {
    return this.zaznamDialogy.pridat({ sadId: this.strom.sadId, stromId: this.strom.id });
  }

  upravitZaznam(zaznam: Zaznam): Promise<void> {
    return this.zaznamDialogy.upravit(zaznam);
  }

  akce(akce: AkceDetailu): Promise<boolean> {
    return this.modalController.dismiss(this.strom, akce);
  }
}
