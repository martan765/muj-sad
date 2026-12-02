import { Component } from '@angular/core';
import { IonButtons, IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';

import { UcetTlacitkoComponent } from '../components/ucet-tlacitko/ucet-tlacitko.component';

@Component({
  selector: 'app-prehled',
  templateUrl: 'prehled.page.html',
  styleUrls: ['prehled.page.scss'],
  imports: [IonButtons, IonContent, IonHeader, IonTitle, IonToolbar, UcetTlacitkoComponent],
})
export class PrehledPage {}
