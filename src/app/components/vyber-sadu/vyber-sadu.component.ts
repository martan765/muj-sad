import { Component, computed, inject } from '@angular/core';
import { IonButton, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronDown } from 'ionicons/icons';

import { SadDialogyService } from '../../services/sad-dialogy.service';
import { SadService } from '../../services/sad.service';

// tlačítko s názvem sadu do hlavičky, klepnutím se otevře výběr
@Component({
  selector: 'app-vyber-sadu',
  template: `
    <ion-button class="vyber-sadu" [attr.aria-label]="popis()" (click)="vybrat()">
      <span class="nazev">{{ nazev() }}</span>
      <ion-icon slot="end" name="chevron-down"></ion-icon>
    </ion-button>
  `,
  styles: `
    .vyber-sadu {
      max-width: min(62vw, 320px);
      // stejné písmo jako nadpis v hlavičce (global.scss)
      font-size: 1.0625rem;
      text-transform: none;
      font-weight: 600;
      letter-spacing: 0;
    }

    // vyšší řádek, jinak overflow: hidden ořízne háčky a ocásky (ý, j, g)
    .nazev {
      overflow: hidden;
      padding-block: 2px;
      line-height: 1.3;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  `,
  imports: [IonButton, IonIcon],
})
export class VyberSaduComponent {
  private readonly sadService = inject(SadService);
  private readonly dialogy = inject(SadDialogyService);

  readonly nazev = computed(
    () => this.sadService.aktivniSad()?.nazev ?? (this.sadService.bezSadu() ? 'Žádný sad' : 'Sad'),
  );
  readonly popis = computed(() =>
    this.sadService.bezSadu() ? 'Žádný sad, založit nový' : `Sad: ${this.nazev()}, změnit`,
  );

  constructor() {
    addIcons({ chevronDown });
    void this.sadService.initialize();
  }

  vybrat(): Promise<void> {
    return this.dialogy.vybrat();
  }
}
