import { Component, booleanAttribute, input } from '@angular/core';

export type Ilustrace = 'stromy' | 'ukoly' | 'hotovo' | 'hledani' | 'sad';

// prázdná stránka s obrázkem, nadpisem a akcí (tlačítko se vkládá dovnitř)
@Component({
  selector: 'app-prazdny-stav',
  templateUrl: 'prazdny-stav.component.html',
  styleUrls: ['prazdny-stav.component.scss'],
})
export class PrazdnyStavComponent {
  readonly ilustrace = input.required<Ilustrace>();
  readonly nadpis = input.required<string>();
  readonly text = input<string>('');
  // menší varianta do karty nebo přes mapu
  readonly kompaktni = input(false, { transform: booleanAttribute });
}
