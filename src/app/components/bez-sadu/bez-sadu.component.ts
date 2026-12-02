import { Component, booleanAttribute, inject, input } from '@angular/core';
import { IonButton, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add } from 'ionicons/icons';

import { SadDialogyService } from '../../services/sad-dialogy.service';
import { PrazdnyStavComponent } from '../prazdny-stav/prazdny-stav.component';

// výzva na každé záložce, když uživatel smazal všechny sady
@Component({
  selector: 'app-bez-sadu',
  template: `
    <app-prazdny-stav
      ilustrace="sad"
      nadpis="Zatím nemáte žádný sad"
      text="Založte sad, zadejte jeho rozměry a pak do něj můžete přidávat stromy a úkoly."
      [kompaktni]="kompaktni()"
    >
      <ion-button shape="round" (click)="zalozit()">
        <ion-icon slot="start" name="add"></ion-icon>
        Založit sad
      </ion-button>
    </app-prazdny-stav>
  `,
  imports: [IonButton, IonIcon, PrazdnyStavComponent],
})
export class BezSaduComponent {
  private readonly dialogy = inject(SadDialogyService);

  readonly kompaktni = input(false, { transform: booleanAttribute });

  constructor() {
    addIcons({ add });
  }

  async zalozit(): Promise<void> {
    await this.dialogy.pridat();
  }
}
