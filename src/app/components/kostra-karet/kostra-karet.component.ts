import { Component, computed, input } from '@angular/core';
import { IonCard, IonCardContent, IonCardHeader, IonSkeletonText } from '@ionic/angular';

// šedé obrysy karet v Přehledu, než se načtou sady a stromy
@Component({
  selector: 'app-kostra-karet',
  template: `
    @for (k of karty(); track k) {
      <ion-card class="kostra" aria-busy="true" aria-label="Načítám…">
        <ion-card-header>
          <ion-skeleton-text [animated]="true" class="nadpis"></ion-skeleton-text>
        </ion-card-header>
        <ion-card-content>
          <ion-skeleton-text [animated]="true"></ion-skeleton-text>
          <ion-skeleton-text [animated]="true" style="width: 80%"></ion-skeleton-text>
          <ion-skeleton-text [animated]="true" style="width: 60%"></ion-skeleton-text>
        </ion-card-content>
      </ion-card>
    }
  `,
  styles: `
    .nadpis {
      width: 40%;
      height: 20px;
    }

    ion-card-content ion-skeleton-text {
      height: 14px;
      margin-bottom: 10px;
    }
  `,
  imports: [IonCard, IonCardContent, IonCardHeader, IonSkeletonText],
})
export class KostraKaretComponent {
  readonly pocet = input(2);
  readonly karty = computed(() => Array.from({ length: this.pocet() }, (_, i) => i));
}
