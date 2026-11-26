import type { OnInit } from '@angular/core';
import { Component, inject, signal } from '@angular/core';
import { IonButton, IonContent, IonIcon, ModalController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { createOutline, trashOutline } from 'ionicons/icons';
import QRCode from 'qrcode';

import type { Strom } from '../../models/strom';
import { BARVY_DRUHU, BARVY_STAVU } from '../../models/strom';
import { formatDate, popisStari } from '../../utils/datum';
import { qrObsahStromu } from '../../utils/qr';

export type AkceDetailu = 'upravit' | 'smazat';

@Component({
  selector: 'app-strom-detail',
  templateUrl: './strom-detail.component.html',
  styleUrls: ['./strom-detail.component.scss'],
  imports: [IonButton, IonContent, IonIcon],
})
export class StromDetailComponent implements OnInit {
  private readonly modalController = inject(ModalController);

  /** Předává ModalController přes componentProps. */
  strom!: Strom;

  readonly barvyDruhu = BARVY_DRUHU;
  readonly barvyStavu = BARVY_STAVU;
  readonly qrObrazek = signal<string | null>(null);

  constructor() {
    addIcons({ createOutline, trashOutline });
  }

  async ngOnInit(): Promise<void> {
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

  akce(akce: AkceDetailu): Promise<boolean> {
    return this.modalController.dismiss(this.strom, akce);
  }
}
