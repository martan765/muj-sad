import { Component, input } from '@angular/core';
import { IonButtons, IonTitle, IonToolbar } from '@ionic/angular';

import { UcetTlacitkoComponent } from '../ucet-tlacitko/ucet-tlacitko.component';
import { VyberSaduComponent } from '../vyber-sadu/vyber-sadu.component';

// Společná hlavička záložek: vlevo výběr sadu, uprostřed nadpis, vpravo tlačítka stránky a účet.
// Použití: <ion-header><app-hlavicka nazev="Stromy"> …tlačítka… </app-hlavicka></ion-header>
// Druhý řádek (např. přepínač v Úkolech) se vkládá s atributem pod-hlavickou.
@Component({
  selector: 'app-hlavicka',
  template: `
    <ion-toolbar class="se-sadem">
      <ion-buttons slot="start">
        <app-vyber-sadu></app-vyber-sadu>
      </ion-buttons>
      <ion-title>{{ nazev() }}</ion-title>
      <ion-buttons slot="end">
        <ng-content></ng-content>
        <app-ucet-tlacitko></app-ucet-tlacitko>
      </ion-buttons>
    </ion-toolbar>
    <ng-content select="[pod-hlavickou]"></ng-content>
  `,
  // obal nesmí mít vlastní box, jinak by Ionic nepoznal toolbary v hlavičce
  styles: `
    :host {
      display: contents;
    }
  `,
  imports: [IonButtons, IonTitle, IonToolbar, UcetTlacitkoComponent, VyberSaduComponent],
})
export class HlavickaComponent {
  readonly nazev = input.required<string>();
}
