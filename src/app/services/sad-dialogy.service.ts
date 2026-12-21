import { Injectable, inject } from '@angular/core';
import { ActionSheetController, AlertController, ModalController, ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { alertCircle, checkmarkCircle } from 'ionicons/icons';

import { SadFormularComponent } from '../components/sad-formular/sad-formular.component';
import type { Sad } from '../models/sad';
import { popisRozmeru } from '../models/sad';

import { SadService } from './sad.service';
import { StromService } from './strom.service';
import { UkolService } from './ukol.service';
import { ZaznamService } from './zaznam.service';

type VolbaSadu = { akce: 'vybrat'; id: string } | { akce: 'novy' } | { akce: 'upravit' } | { akce: 'smazat' };

// výběr, založení, úprava a smazání sadu
@Injectable({
  providedIn: 'root',
})
export class SadDialogyService {
  private readonly sadService = inject(SadService);
  private readonly stromService = inject(StromService);
  private readonly ukolService = inject(UkolService);
  private readonly zaznamService = inject(ZaznamService);
  private readonly actionSheetController = inject(ActionSheetController);
  private readonly alertController = inject(AlertController);
  private readonly modalController = inject(ModalController);
  private readonly toastController = inject(ToastController);

  constructor() {
    addIcons({ alertCircle, checkmarkCircle });
  }

  async vybrat(): Promise<void> {
    await this.sadService.initialize();
    const aktivni = this.sadService.aktivniSad();

    const sheet = await this.actionSheetController.create({
      header: 'Vyberte sad',
      buttons: [
        ...this.sadService.sady().map((sad) => ({
          text: `${sad.id === aktivni?.id ? '✓ ' : ''}${sad.nazev} (${popisRozmeru(sad)})`,
          data: { akce: 'vybrat', id: sad.id } satisfies VolbaSadu,
        })),
        { text: '+ Nový sad', data: { akce: 'novy' } satisfies VolbaSadu },
        ...(aktivni
          ? [
              {
                text: `Upravit „${aktivni.nazev}“`,
                cssClass: 'akce-upravit',
                data: { akce: 'upravit' } satisfies VolbaSadu,
              },
            ]
          : []),
        ...(aktivni
          ? [
              {
                text: `Smazat „${aktivni.nazev}“`,
                role: 'destructive',
                cssClass: 'akce-smazat',
                data: { akce: 'smazat' } satisfies VolbaSadu,
              },
            ]
          : []),
        { text: 'Zrušit', role: 'cancel' },
      ],
    });
    await sheet.present();

    const { data } = await sheet.onDidDismiss<VolbaSadu>();
    switch (data?.akce) {
      case 'vybrat':
        await this.sadService.nastavitAktivni(data.id);
        break;
      case 'novy':
        await this.pridat();
        break;
      case 'upravit':
        if (aktivni) await this.upravit(aktivni);
        break;
      case 'smazat':
        if (aktivni) await this.smazat(aktivni);
        break;
    }
  }

  async pridat(): Promise<Sad | null> {
    const sad = await this.formular();
    if (!sad) {
      return null;
    }
    await this.sadService.add(sad);
    await this.sadService.nastavitAktivni(sad.id);
    await this.toast(`Sad „${sad.nazev}“ založen`);
    return sad;
  }

  async upravit(sad: Sad): Promise<Sad | null> {
    const upraveny = await this.formular(sad);
    if (!upraveny) {
      return null;
    }
    await this.sadService.update(upraveny);
    await this.toast('Změny uloženy');
    return upraveny;
  }

  // sad se maže i se stromy, proto se nejdřív ptáme
  async smazat(sad: Sad): Promise<boolean> {
    await this.stromService.initialize();
    const pocet = this.stromService.stromy().filter((strom) => strom.sadId === sad.id).length;
    const posledni = this.sadService.sady().length <= 1;
    const alert = await this.alertController.create({
      header: posledni ? 'Smazat poslední sad?' : 'Smazat sad?',
      message:
        `Sad „${sad.nazev}“ ${pocet ? `i ${pocetStromu(pocet)} v něm ` : ''}se smaže natrvalo i s úkoly a deníkem.` +
        (posledni ? ' Nezůstane vám žádný sad, nový můžete kdykoli založit.' : ''),
      buttons: [
        { text: 'Zrušit', role: 'cancel' },
        { text: 'Smazat', role: 'destructive' },
      ],
    });
    await alert.present();

    const { role } = await alert.onDidDismiss();
    if (role !== 'destructive') {
      return false;
    }

    const smazano = await this.sadService.remove(sad.id);
    if (smazano) {
      await this.stromService.removeVSadu(sad.id);
      await this.ukolService.removeSadu(sad.id);
      await this.zaznamService.removeSadu(sad.id);
      await this.toast(`Sad „${sad.nazev}“ smazán`);
    }
    return smazano;
  }

  private async formular(sad?: Sad): Promise<Sad | null> {
    const modal = await this.modalController.create({
      component: SadFormularComponent,
      componentProps: { sad },
    });
    await modal.present();

    const { data, role } = await modal.onWillDismiss<Sad>();
    return role === 'confirm' && data ? data : null;
  }

  private async toast(message: string, color: 'success' | 'warning' = 'success'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      icon: color === 'success' ? 'checkmark-circle' : 'alert-circle',
      color,
      duration: 2500,
      position: 'bottom',
      positionAnchor: 'tab-bar',
    });
    await toast.present();
  }
}

function pocetStromu(pocet: number): string {
  if (pocet === 1) return '1 strom';
  if (pocet <= 4) return `${pocet} stromy`;
  return `${pocet} stromů`;
}
