import { Injectable, inject } from '@angular/core';
import {
  ActionSheetController,
  AlertController,
  LoadingController,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { alertCircle, checkmarkCircle } from 'ionicons/icons';

import { SadFormularComponent } from '../components/sad-formular/sad-formular.component';
import type { Poloha, Sad } from '../models/sad';
import { popisPolohy, popisRozmeru } from '../models/sad';

import { MapyCzService } from './mapy-cz.service';
import { ChybaPolohy, PolohaService } from './poloha.service';
import { SadService } from './sad.service';
import { StromService } from './strom.service';
import { UkolService } from './ukol.service';

type VolbaSadu = { akce: 'vybrat'; id: string } | { akce: 'novy' } | { akce: 'upravit' } | { akce: 'smazat' };

// výběr, založení, úprava a smazání sadu
@Injectable({
  providedIn: 'root',
})
export class SadDialogyService {
  private readonly sadService = inject(SadService);
  private readonly stromService = inject(StromService);
  private readonly ukolService = inject(UkolService);
  private readonly actionSheetController = inject(ActionSheetController);
  private readonly alertController = inject(AlertController);
  private readonly modalController = inject(ModalController);
  private readonly toastController = inject(ToastController);
  private readonly loadingController = inject(LoadingController);
  private readonly polohaService = inject(PolohaService);
  private readonly mapyCz = inject(MapyCzService);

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
        ...(aktivni ? [{ text: `Upravit „${aktivni.nazev}“`, data: { akce: 'upravit' } satisfies VolbaSadu }] : []),
        ...(aktivni
          ? [{ text: `Smazat „${aktivni.nazev}“`, role: 'destructive', data: { akce: 'smazat' } satisfies VolbaSadu }]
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
        `Sad „${sad.nazev}“ ${pocet ? `i ${pocetStromu(pocet)} v něm ` : ''}se smaže natrvalo i s úkoly.` +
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
      await this.toast(`Sad „${sad.nazev}“ smazán`);
    }
    return smazano;
  }

  // tlačítko na mapě: uloží GPS telefonu jako pevnou polohu aktivního sadu
  async ulozitAktualniPolohu(): Promise<boolean> {
    const sad = this.sadService.aktivniSad();
    if (!sad) {
      return false;
    }

    const nacitani = await this.loadingController.create({ message: 'Zjišťuji polohu…' });
    await nacitani.present();
    let poloha: Poloha;
    let adresa: string | null;
    try {
      poloha = await this.polohaService.aktualniPoloha();
      adresa = await this.mapyCz.adresaZPolohy(poloha);
    } catch (error) {
      await this.toast(error instanceof ChybaPolohy ? error.message : 'Polohu se nepodařilo zjistit.', 'warning');
      return false;
    } finally {
      await nacitani.dismiss();
    }

    const zdroj = sad.polohaZeSadu ? this.sadService.sady().find((s) => s.id === sad.polohaZeSadu) : undefined;
    let poznamka = '';
    if (zdroj) {
      poznamka = ` Sad teď bere polohu ze sadu „${zdroj.nazev}“ – propojení se zruší.`;
    } else if (sad.poloha) {
      poznamka = ' Původní poloha se přepíše.';
    }
    const alert = await this.alertController.create({
      header: `Uložit polohu sadu „${sad.nazev}“?`,
      message: (adresa ? `${adresa} (${popisPolohy(poloha)}).` : popisPolohy(poloha)) + poznamka,
      buttons: [
        { text: 'Zrušit', role: 'cancel' },
        { text: 'Uložit', role: 'confirm' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role !== 'confirm') {
      return false;
    }

    // stará adresa k nové poloze nepatří
    const { polohaZeSadu: _, adresa: __, ...bezPropojeni } = sad;
    await this.sadService.update({ ...bezPropojeni, poloha, ...(adresa && { adresa }) });
    await this.toast('Poloha sadu uložena');
    return true;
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
