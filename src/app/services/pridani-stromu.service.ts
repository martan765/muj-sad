import { Injectable, inject } from '@angular/core';
import { ModalController, ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircle } from 'ionicons/icons';

import { PridatStromComponent } from '../components/pridat-strom/pridat-strom.component';
import type { Strom } from '../models/strom';

import { StromService } from './strom.service';

/** Otevře formulář pro nový strom, uloží ho a potvrdí uživateli. Sdílené pro všechny záložky. */
@Injectable({
  providedIn: 'root',
})
export class PridaniStromuService {
  private readonly stromService = inject(StromService);
  private readonly modalController = inject(ModalController);
  private readonly toastController = inject(ToastController);

  constructor() {
    addIcons({ checkmarkCircle });
  }

  async otevritFormular(): Promise<Strom | null> {
    const modal = await this.modalController.create({
      component: PridatStromComponent,
    });
    await modal.present();

    const { data, role } = await modal.onWillDismiss<Strom>();

    if (role !== 'confirm' || !data) {
      return null;
    }

    await this.stromService.add(data);

    const toast = await this.toastController.create({
      message: `Přidáno do sadu: ${data.druh} ${data.odruda}`,
      icon: 'checkmark-circle',
      color: 'success',
      duration: 2500,
      position: 'bottom',
      positionAnchor: 'tab-bar',
    });
    await toast.present();

    return data;
  }
}
