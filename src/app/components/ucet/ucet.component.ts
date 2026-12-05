import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AlertController,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonInputPasswordToggle,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircle, close, cloudDoneOutline, leaf, personCircle, warningOutline } from 'ionicons/icons';

import { FirebaseAuthService } from '../../services/firebase-auth.service';
import { StromService } from '../../services/strom.service';
import { UcetService } from '../../services/ucet.service';
import { UkolService } from '../../services/ukol.service';
import { zpravaChyby } from '../../utils/auth-chyby';

type Rezim = 'registrace' | 'prihlaseni';

@Component({
  selector: 'app-ucet',
  templateUrl: './ucet.component.html',
  styleUrls: ['./ucet.component.scss'],
  imports: [
    FormsModule,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonInputPasswordToggle,
    IonLabel,
    IonSegment,
    IonSegmentButton,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class UcetComponent {
  readonly auth = inject(FirebaseAuthService);
  private readonly ucet = inject(UcetService);
  private readonly stromService = inject(StromService);
  private readonly ukolService = inject(UkolService);
  private readonly modalController = inject(ModalController);
  private readonly alertController = inject(AlertController);
  private readonly toastController = inject(ToastController);

  // true = uvítací okno po spuštění appky (předává se přes componentProps)
  uvitani = false;

  readonly rezim = signal<Rezim>('registrace');
  readonly pracuji = signal(false);
  readonly chyba = signal('');

  // při přihlášení do jiného účtu by se tahle data „ztratila“, tak na to upozorníme
  readonly maData = computed(() => this.stromService.stromy().length > 0 || this.ukolService.ukoly().length > 0);

  email = '';
  heslo = '';

  constructor() {
    addIcons({ checkmarkCircle, close, cloudDoneOutline, leaf, personCircle, warningOutline });
  }

  zavrit(): Promise<boolean> {
    return this.modalController.dismiss();
  }

  zmenitRezim(rezim: unknown): void {
    if (rezim === 'registrace' || rezim === 'prihlaseni') {
      this.rezim.set(rezim);
      this.chyba.set('');
    }
  }

  async odeslat(): Promise<void> {
    const email = this.email.trim();
    if (!email || !this.heslo) {
      this.chyba.set('Vyplňte e-mail i heslo.');
      return;
    }

    await this.provest(async () => {
      if (this.rezim() === 'registrace') {
        await this.ucet.registrovat(email, this.heslo);
        await this.toast('Účet vytvořen, sad máte uložený v něm');
      } else {
        await this.ucet.prihlasit(email, this.heslo);
        await this.toast('Přihlášeno');
      }
      this.heslo = '';
      await this.zavrit();
    });
  }

  async zapomenuteHeslo(): Promise<void> {
    const email = this.email.trim();
    if (!email) {
      this.chyba.set('Napište svůj e-mail a klikněte na „Zapomenuté heslo?“ znovu.');
      return;
    }
    await this.provest(async () => {
      await this.ucet.obnovitHeslo(email);
      // Firebase z bezpečnostních důvodů neprozradí, jestli účet existuje
      await this.toast('Pokud účet existuje, přišel vám e-mail s odkazem na nové heslo');
    });
  }

  async odhlasit(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Odhlásit se?',
      message: 'Data zůstanou v účtu. Na tomto zařízení začnete s prázdným sadem, dokud se znovu nepřihlásíte.',
      buttons: [
        { text: 'Zrušit', role: 'cancel' },
        { text: 'Odhlásit', role: 'destructive' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role !== 'destructive') {
      return;
    }

    await this.provest(async () => {
      await this.ucet.odhlasit();
      await this.toast('Odhlášeno');
      await this.zavrit();
    });
  }

  // společné pro všechny akce - spinner na tlačítku a česká chybová hláška
  private async provest(akce: () => Promise<void>): Promise<void> {
    this.pracuji.set(true);
    this.chyba.set('');
    try {
      await akce();
    } catch (error) {
      console.error(error);
      this.chyba.set(zpravaChyby(error));
    } finally {
      this.pracuji.set(false);
    }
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
