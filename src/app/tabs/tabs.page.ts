import { Component, ElementRef, inject } from '@angular/core';
import { IonBadge, IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { mapOutline, leafOutline, checkboxOutline, statsChartOutline } from 'ionicons/icons';

import { UkolService } from '../services/ukol.service';

// pořadí záložek zleva doprava - podle něj se pozná, kam stránka přijíždí
export const ZALOZKY = ['mapa', 'stromy', 'ukoly', 'prehled'] as const;

// 1 = nová záložka je vpravo (přijede zprava), -1 = vlevo, 0 = bez animace
export function smerPrechodu(z: string | null, na: string): number {
  const odkud = ZALOZKY.indexOf(z as (typeof ZALOZKY)[number]);
  const kam = ZALOZKY.indexOf(na as (typeof ZALOZKY)[number]);
  if (odkud < 0 || kam < 0 || odkud === kam) {
    return 0;
  }
  return kam > odkud ? 1 : -1;
}

@Component({
  selector: 'app-tabs',
  templateUrl: 'tabs.page.html',
  imports: [IonBadge, IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
})
export class TabsPage {
  readonly ukolService = inject(UkolService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private aktualni: string | null = null;

  constructor() {
    addIcons({ mapOutline, leafOutline, checkboxOutline, statsChartOutline });
    void this.ukolService.initialize();
  }

  // přechod do boku jako při swipu; první zobrazení po startu bez animace
  poZmeneZalozky(event: { tab: string }): void {
    const smer = smerPrechodu(this.aktualni, event.tab);
    this.aktualni = event.tab;
    if (!smer || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const stranka = this.host.nativeElement.querySelector<HTMLElement>(`app-${event.tab}`);
    stranka?.animate?.(
      [
        { transform: `translateX(${smer * 30}%)`, opacity: 0.3 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 280, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
  }
}
