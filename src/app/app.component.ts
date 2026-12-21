import { Component, inject } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { IonApp, IonRouterOutlet, ModalController } from '@ionic/angular';

import { UcetComponent } from './components/ucet/ucet.component';
import { FirebaseAuthService } from './services/firebase-auth.service';
import { NotifikaceService } from './services/notifikace.service';
import { VzhledService } from './services/vzhled.service';

export const UVITANI_KEY = 'uvitaniZobrazeno';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
  private readonly auth = inject(FirebaseAuthService);
  private readonly modalController = inject(ModalController);
  private readonly vzhled = inject(VzhledService);
  private readonly notifikace = inject(NotifikaceService);

  // hotovo, až doběhne přihlášení i případné uvítání (hodí se v testech)
  readonly spusteno: Promise<void>;

  constructor() {
    // světlý/tmavý režim co nejdřív, ať aplikace při startu neproblikne
    void this.vzhled.initialize();

    // přihlášení se rozběhne hned při startu, služby s daty pak čekají na stejný Promise
    this.spusteno = this.spustit();
  }

  private async spustit(): Promise<void> {
    try {
      await this.auth.initialize();
      // upozornění plánují podle dat, takže až po přihlášení
      void this.notifikace.initialize();
      await this.ukazatUvitani();
    } catch (error) {
      console.error('Přihlášení se nezdařilo.', error);
    }
  }

  // Uvítání s nabídkou účtu jen jednou - při první instalaci, nebo po aktualizaci na verzi s účty.
  // Kdo je už přihlášený e-mailem, ho nepotřebuje.
  private async ukazatUvitani(): Promise<void> {
    if (!this.auth.jeAnonymni()) {
      return;
    }
    const { value } = await Preferences.get({ key: UVITANI_KEY });
    if (value) {
      return;
    }

    const modal = await this.modalController.create({ component: UcetComponent, componentProps: { uvitani: true } });
    await modal.present();
    await modal.onDidDismiss();
    await Preferences.set({ key: UVITANI_KEY, value: '1' });
  }
}
