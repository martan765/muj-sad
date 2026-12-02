import { Injectable, inject } from '@angular/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { ModalController, ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircle } from 'ionicons/icons';

import { UkolFormularComponent } from '../components/ukol-formular/ukol-formular.component';
import type { Ukol } from '../models/ukol';

import { UkolService } from './ukol.service';

// formulář, odškrtnutí a mazání úkolů - sdílené pro záložku Úkoly i detail stromu
@Injectable({
  providedIn: 'root',
})
export class UkolDialogyService {
  private readonly ukolService = inject(UkolService);
  private readonly toastController = inject(ToastController);
  private readonly modalController = inject(ModalController);

  constructor() {
    addIcons({ checkmarkCircle });
  }

  // se stromId se strom ve formuláři rovnou předvyplní
  async pridat(stromId?: string): Promise<Ukol | null> {
    const ukol = await this.formular({ stromId });
    if (!ukol) {
      return null;
    }
    await this.ukolService.add(ukol);
    await this.toast(`Úkol přidán: ${ukol.nazev}`);
    return ukol;
  }

  async upravit(ukol: Ukol): Promise<Ukol | null> {
    const upraveny = await this.formular({ ukol });
    if (!upraveny) {
      return null;
    }
    await this.ukolService.update(upraveny);
    await this.toast('Změny uloženy');
    return upraveny;
  }

  async prepnoutHotovo(ukol: Ukol): Promise<void> {
    await this.ukolService.prepnoutHotovo(ukol.id);
    if (!ukol.hotovo) {
      try {
        await Haptics.impact({ style: ImpactStyle.Light });
      } catch {
        // bez vibrací nevadí
      }
    }
  }

  async smazat(ukol: Ukol): Promise<void> {
    await this.ukolService.remove(ukol.id);

    const toast = await this.toastController.create({
      message: `Smazáno: ${ukol.nazev}`,
      duration: 4000,
      position: 'bottom',
      positionAnchor: 'tab-bar',
      buttons: [{ text: 'Vrátit', role: 'undo' }],
    });
    await toast.present();

    const { role } = await toast.onDidDismiss();
    if (role === 'undo') {
      await this.ukolService.add(ukol);
    }
  }

  private async formular(props: { ukol?: Ukol; stromId?: string }): Promise<Ukol | null> {
    const modal = await this.modalController.create({
      component: UkolFormularComponent,
      componentProps: props,
    });
    await modal.present();

    const { data, role } = await modal.onWillDismiss<Ukol>();
    return role === 'confirm' && data ? data : null;
  }

  private async toast(message: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      icon: 'checkmark-circle',
      color: 'success',
      duration: 2500,
      position: 'bottom',
      positionAnchor: 'tab-bar',
    });
    await toast.present();
  }
}
