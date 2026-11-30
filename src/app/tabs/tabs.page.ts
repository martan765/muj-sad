import { Component, inject } from '@angular/core';
import { IonBadge, IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { mapOutline, leafOutline, checkboxOutline, statsChartOutline } from 'ionicons/icons';

import { UkolService } from '../services/ukol.service';

@Component({
  selector: 'app-tabs',
  templateUrl: 'tabs.page.html',
  imports: [IonBadge, IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
})
export class TabsPage {
  readonly ukolService = inject(UkolService);

  constructor() {
    addIcons({ mapOutline, leafOutline, checkboxOutline, statsChartOutline });
    void this.ukolService.initialize();
  }
}
