import { Component, inject } from '@angular/core';
import { IonButton, IonIcon, ModalController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { personCircle, personCircleOutline } from 'ionicons/icons';

import { FirebaseAuthService } from '../../services/firebase-auth.service';
import { UcetComponent } from '../ucet/ucet.component';

// ikonka účtu do hlavičky – plná, když je uživatel přihlášený e-mailem
@Component({
  selector: 'app-ucet-tlacitko',
  template: `
    <ion-button [attr.aria-label]="auth.jeAnonymni() ? 'Účet, nepřihlášen' : 'Účet, přihlášen'" (click)="otevrit()">
      <ion-icon slot="icon-only" [name]="auth.jeAnonymni() ? 'person-circle-outline' : 'person-circle'"></ion-icon>
    </ion-button>
  `,
  imports: [IonButton, IonIcon],
})
export class UcetTlacitkoComponent {
  readonly auth = inject(FirebaseAuthService);
  private readonly modalController = inject(ModalController);

  constructor() {
    addIcons({ personCircle, personCircleOutline });
  }

  async otevrit(): Promise<void> {
    const modal = await this.modalController.create({ component: UcetComponent });
    await modal.present();
  }
}
