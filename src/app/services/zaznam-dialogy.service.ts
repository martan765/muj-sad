import { Injectable, inject } from '@angular/core';
import { ModalController, ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircle } from 'ionicons/icons';

import type { VysledekFormulareZaznamu } from '../components/zaznam-formular/zaznam-formular.component';
import { ZaznamFormularComponent } from '../components/zaznam-formular/zaznam-formular.component';
import type { Ukol } from '../models/ukol';
import type { Zaznam } from '../models/zaznam';
import { formatDate } from '../utils/datum';
import { shrnutiZaznamu } from '../utils/zaznamy';

import { ZaznamService } from './zaznam.service';

// u těchto typů má smysl se po odškrtnutí úkolu doptat na podrobnosti
const S_PODROBNOSTMI: readonly Ukol['typ'][] = ['Sklizeň', 'Postřik'];

// formulář a mazání záznamů deníku - sdílené pro detail stromu, Úkoly i Přehled
@Injectable({
  providedIn: 'root',
})
export class ZaznamDialogyService {
  private readonly zaznamService = inject(ZaznamService);
  private readonly modalController = inject(ModalController);
  private readonly toastController = inject(ToastController);

  constructor() {
    addIcons({ checkmarkCircle });
  }

  // vychozi předvyplní formulář (strom, typ…)
  async pridat(vychozi: Partial<Zaznam> = {}): Promise<Zaznam | null> {
    const { data, role } = await this.formular({ vychozi });
    if (role !== 'confirm' || !data) {
      return null;
    }
    const zaznam = await this.zaznamService.add(data);
    await this.toast(`Zapsáno: ${shrnutiZaznamu(zaznam)}`);
    return zaznam;
  }

  async upravit(zaznam: Zaznam): Promise<void> {
    const { data, role } = await this.formular({ zaznam });
    if (role === 'smazat') {
      await this.smazat(zaznam);
    } else if (role === 'confirm' && data) {
      await this.zaznamService.update(data);
      await this.toast('Změny uloženy');
    }
  }

  async smazat(zaznam: Zaznam): Promise<void> {
    await this.zaznamService.remove(zaznam.id);

    const toast = await this.toastController.create({
      message: `Smazáno: ${shrnutiZaznamu(zaznam)}`,
      duration: 4000,
      position: 'bottom',
      positionAnchor: 'tab-bar',
      buttons: [{ text: 'Vrátit', role: 'undo' }],
    });
    await toast.present();

    const { role } = await toast.onDidDismiss();
    if (role === 'undo') {
      await this.zaznamService.add(zaznam);
    }
  }

  // Odškrtnutý úkol se zapíše do deníku. U sklizně a postřiku se nejdřív zeptáme na
  // množství / přípravek; „Přeskočit“ zapíše jen to, že se to udělalo.
  async zUkolu(ukol: Ukol): Promise<Zaznam> {
    const zaklad: Zaznam = {
      id: crypto.randomUUID(),
      sadId: ukol.sadId,
      ...(ukol.stromId && { stromId: ukol.stromId }),
      typ: ukol.typ,
      datum: ukol.hotovoDne ?? formatDate(new Date()),
      // vlastní název úkolu („Zimní řez jabloní“) se hodí i v deníku
      ...(ukol.nazev !== ukol.typ && { poznamka: ukol.nazev }),
      ukolId: ukol.id,
      createdAt: new Date().toISOString(),
    };

    if (!S_PODROBNOSTMI.includes(ukol.typ)) {
      return this.zaznamService.add(zaklad);
    }

    const { data, role } = await this.formular({ vychozi: zaklad, zUkolu: true });
    const zaznam = await this.zaznamService.add(role === 'confirm' && data ? data : zaklad);
    if (role === 'confirm') {
      await this.toast(`Zapsáno: ${shrnutiZaznamu(zaznam)}`);
    }
    return zaznam;
  }

  private async formular(props: {
    zaznam?: Zaznam;
    vychozi?: Partial<Zaznam>;
    zUkolu?: boolean;
  }): Promise<{ data?: Zaznam; role?: VysledekFormulareZaznamu | string }> {
    await this.zaznamService.initialize();
    const modal = await this.modalController.create({
      component: ZaznamFormularComponent,
      componentProps: props,
    });
    await modal.present();
    return modal.onWillDismiss<Zaznam>();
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
