import { Injectable, inject } from '@angular/core';
import { CapacitorBarcodeScanner, CapacitorBarcodeScannerTypeHint } from '@capacitor/barcode-scanner';
import { Capacitor } from '@capacitor/core';
import { ModalController, ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { alertCircle, checkmarkCircle } from 'ionicons/icons';

import { PridatStromComponent } from '../components/pridat-strom/pridat-strom.component';
import type { AkceDetailu } from '../components/strom-detail/strom-detail.component';
import { StromDetailComponent } from '../components/strom-detail/strom-detail.component';
import type { Pozice, Strom } from '../models/strom';
import { popisStromu } from '../utils/popis-stromu';
import { idStromuZQr } from '../utils/qr';

import { SadService } from './sad.service';
import { StromService } from './strom.service';
import { UkolService } from './ukol.service';
import { ZaznamService } from './zaznam.service';

/** Formulář, detail, mazání a skenování stromu - sdílené pro všechny záložky. */
@Injectable({
  providedIn: 'root',
})
export class StromDialogyService {
  private readonly stromService = inject(StromService);
  private readonly sadService = inject(SadService);
  private readonly ukolService = inject(UkolService);
  private readonly zaznamService = inject(ZaznamService);
  private readonly modalController = inject(ModalController);
  private readonly toastController = inject(ToastController);

  constructor() {
    addIcons({ alertCircle, checkmarkCircle });
  }

  /** Otevře formulář pro nový strom; s pozicí ho rovnou umístí na mapu. */
  async pridat(pozice?: Pozice): Promise<Strom | null> {
    const strom = await this.formular({ pozice });
    if (!strom) {
      return null;
    }
    await this.stromService.add(strom);
    await this.toast(
      `Přidáno do sadu: ${popisStromu(this.stromService.stromy().find((s) => s.id === strom.id) ?? strom)}`,
    );
    return strom;
  }

  async upravit(strom: Strom): Promise<Strom | null> {
    const upraveny = await this.formular({ strom });
    if (!upraveny) {
      return null;
    }
    await this.stromService.update(upraveny);
    await this.toast('Změny uloženy');
    return upraveny;
  }

  /** Detail jako vysouvací panel zespodu. Z něj jde strom upravit nebo smazat. */
  async detail(strom: Strom): Promise<void> {
    const modal = await this.modalController.create({
      component: StromDetailComponent,
      componentProps: { strom },
      breakpoints: [0, 0.6, 1],
      initialBreakpoint: 0.6,
      handle: true,
    });
    await modal.present();

    const { role } = await modal.onWillDismiss<Strom>();
    switch (role as AkceDetailu | undefined) {
      case 'upravit':
        await this.upravit(strom);
        break;
      case 'smazat':
        await this.smazat(strom);
        break;
    }
  }

  /** Smaže strom a nabídne „Vrátit“. */
  async smazat(strom: Strom): Promise<void> {
    await this.stromService.remove(strom.id);
    // úkoly a deník stromu jdou pryč s ním
    const ukoly = await this.ukolService.removeStromu(strom.id);
    const zaznamy = await this.zaznamService.removeStromu(strom.id);

    const toast = await this.toastController.create({
      message: `Smazáno: ${popisStromu(strom)}`,
      duration: 4000,
      position: 'bottom',
      positionAnchor: 'tab-bar',
      buttons: [{ text: 'Vrátit', role: 'undo' }],
    });
    await toast.present();

    const { role } = await toast.onDidDismiss();
    if (role === 'undo') {
      await this.stromService.add(strom);
      await this.ukolService.obnovit(ukoly);
      await this.zaznamService.obnovit(zaznamy);
    }
  }

  /** Naskenuje QR štítek a otevře detail stromu. */
  async skenovat(): Promise<void> {
    if (!(await this.kameraNaWebuDostupna())) {
      await this.toast('Kamera není dostupná. Povolte jí přístup a zkuste to znovu.', 'warning');
      return;
    }

    let text: string;
    try {
      const vysledek = await CapacitorBarcodeScanner.scanBarcode({
        hint: CapacitorBarcodeScannerTypeHint.QR_CODE,
        scanInstructions: 'Namiřte na QR štítek stromu',
        cancelButtonAccessibilityLabel: 'Zrušit',
      });
      text = vysledek.ScanResult;
    } catch (error) {
      // Zrušení uživatelem i chybějící kamera skončí tady.
      console.warn('Skenování bylo přerušeno.', error);
      return;
    }

    const id = idStromuZQr(text ?? '');
    await this.stromService.initialize();
    const strom = this.stromService.stromy().find((s) => s.id === id);

    if (!strom) {
      await this.toast('Tento QR kód nepatří žádnému stromu v sadu.', 'warning');
      return;
    }
    if (strom.sadId !== this.sadService.aktivniSadId()) {
      await this.sadService.nastavitAktivni(strom.sadId);
      const sad = this.sadService.aktivniSad();
      if (sad) await this.toast(`Přepnuto na sad „${sad.nazev}“`);
    }
    await this.detail(strom);
  }

  /**
   * Webová verze skeneru při odepřené kameře nechá viset prázdné okno a nikdy neskončí,
   * proto přístup ke kameře ověříme předem. V nativní aplikaci řeší oprávnění systém.
   */
  private async kameraNaWebuDostupna(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      return true;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((track) => track.stop());
      return true;
    } catch {
      return false;
    }
  }

  private async formular(props: { strom?: Strom; pozice?: Pozice }): Promise<Strom | null> {
    const modal = await this.modalController.create({
      component: PridatStromComponent,
      componentProps: props,
    });
    await modal.present();

    const { data, role } = await modal.onWillDismiss<Strom>();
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
