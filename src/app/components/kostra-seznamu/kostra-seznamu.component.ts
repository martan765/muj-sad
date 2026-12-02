import { Component, computed, input } from '@angular/core';
import { IonItem, IonLabel, IonList, IonSkeletonText } from '@ionic/angular';

// šedé obrysy položek, než se načtou data (místo točícího kolečka)
@Component({
  selector: 'app-kostra-seznamu',
  template: `
    <ion-list lines="full" class="kostra" aria-busy="true" aria-label="Načítám…">
      @for (r of radky(); track r) {
        <ion-item>
          <ion-skeleton-text slot="start" class="kulate" [animated]="true"></ion-skeleton-text>
          <ion-label>
            <h2><ion-skeleton-text [animated]="true" [style.width.%]="r % 2 ? 55 : 70"></ion-skeleton-text></h2>
            <p><ion-skeleton-text [animated]="true" [style.width.%]="r % 2 ? 40 : 30"></ion-skeleton-text></p>
          </ion-label>
        </ion-item>
      }
    </ion-list>
  `,
  styles: `
    .kostra {
      max-width: 40rem;
      margin: 0 auto;
    }

    .kulate {
      width: 40px;
      height: 40px;
      margin-inline-end: 14px;
      border-radius: 50%;
    }

    h2 ion-skeleton-text {
      height: 16px;
    }

    p ion-skeleton-text {
      height: 12px;
    }
  `,
  imports: [IonItem, IonLabel, IonList, IonSkeletonText],
})
export class KostraSeznamuComponent {
  readonly pocet = input(5);
  readonly radky = computed(() => Array.from({ length: this.pocet() }, (_, i) => i));
}
