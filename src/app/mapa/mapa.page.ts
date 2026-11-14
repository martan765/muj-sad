import type { OnInit } from '@angular/core';
import { Component, inject } from '@angular/core';
import { IonContent, IonFab, IonFabButton, IonHeader, IonIcon, IonTitle, IonToolbar } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add } from 'ionicons/icons';

import { PridaniStromuService } from '../services/pridani-stromu.service';
import { StromService } from '../services/strom.service';

@Component({
  selector: 'app-mapa',
  templateUrl: 'mapa.page.html',
  styleUrls: ['mapa.page.scss'],
  imports: [IonContent, IonFab, IonFabButton, IonHeader, IonIcon, IonTitle, IonToolbar],
})
export class MapaPage implements OnInit {
  readonly stromService = inject(StromService);
  private readonly pridaniStromu = inject(PridaniStromuService);

  constructor() {
    addIcons({ add });
  }

  ngOnInit(): Promise<void> {
    return this.stromService.initialize();
  }

  async otevritFormular(): Promise<void> {
    await this.pridaniStromu.otevritFormular();
  }
}
