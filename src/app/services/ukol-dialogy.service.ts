import { Injectable, inject } from '@angular/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { ToastController } from '@ionic/angular';

import type { Ukol } from '../models/ukol';

import { UkolService } from './ukol.service';

// odškrtnutí a mazání úkolů – sdílené pro záložku Úkoly i detail stromu
@Injectable({
  providedIn: 'root',
})
export class UkolDialogyService {
  private readonly ukolService = inject(UkolService);
  private readonly toastController = inject(ToastController);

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
}
