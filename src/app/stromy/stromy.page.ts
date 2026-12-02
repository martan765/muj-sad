import type { OnInit } from '@angular/core';
import { Component, computed, inject, signal } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonSearchbar,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, trash } from 'ionicons/icons';

import { BezSaduComponent } from '../components/bez-sadu/bez-sadu.component';
import { KostraSeznamuComponent } from '../components/kostra-seznamu/kostra-seznamu.component';
import { PrazdnyStavComponent } from '../components/prazdny-stav/prazdny-stav.component';
import { UcetTlacitkoComponent } from '../components/ucet-tlacitko/ucet-tlacitko.component';
import { VyberSaduComponent } from '../components/vyber-sadu/vyber-sadu.component';
import type { DruhStromu, Strom } from '../models/strom';
import { BARVY_DRUHU, DRUHY_STROMU } from '../models/strom';
import { SadService } from '../services/sad.service';
import { StromDialogyService } from '../services/strom-dialogy.service';
import { StromService } from '../services/strom.service';
import { formatDate, popisStari } from '../utils/datum';

interface FiltrDruhu {
  druh: DruhStromu | null;
  pocet: number;
}

@Component({
  selector: 'app-stromy',
  templateUrl: 'stromy.page.html',
  styleUrls: ['stromy.page.scss'],
  imports: [
    BezSaduComponent,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonItem,
    IonItemOption,
    IonItemOptions,
    IonItemSliding,
    IonLabel,
    IonList,
    IonSearchbar,
    IonTitle,
    IonToolbar,
    UcetTlacitkoComponent,
    KostraSeznamuComponent,
    PrazdnyStavComponent,
    VyberSaduComponent,
  ],
})
export class StromyPage implements OnInit {
  readonly stromService = inject(StromService);
  readonly sadService = inject(SadService);
  private readonly dialogy = inject(StromDialogyService);

  readonly barvy = BARVY_DRUHU;
  readonly hledat = signal('');
  readonly vybranyDruh = signal<DruhStromu | null>(null);

  // vybraný druh, jen pokud ho v sadu ještě máme (po smazání posledního stromu se filtr chová jako „Vše“)
  readonly aktivniDruh = computed(() => {
    const druh = this.vybranyDruh();
    return druh && this.stromService.stromyAktivnihoSadu().some((s) => s.druh === druh) ? druh : null;
  });

  /** Čipy pro filtr – jen druhy, které v sadu opravdu jsou, v pořadí ze seznamu druhů. */
  readonly filtry = computed<FiltrDruhu[]>(() => {
    const stromy = this.stromService.stromyAktivnihoSadu();
    const druhy = DRUHY_STROMU.map((druh) => ({
      druh,
      pocet: stromy.filter((strom) => strom.druh === druh).length,
    })).filter((filtr) => filtr.pocet > 0);

    return [{ druh: null, pocet: stromy.length }, ...druhy];
  });

  readonly viditelneStromy = computed(() => {
    const hledat = normalizovat(this.hledat().trim());
    const druh = this.aktivniDruh();

    return this.stromService
      .stromyAktivnihoSadu()
      .filter((strom) => !druh || strom.druh === druh)
      .filter((strom) => !hledat || normalizovat(textProHledani(strom)).includes(hledat))
      .sort((a, b) => b.datumVysadby.localeCompare(a.datumVysadby) || b.createdAt.localeCompare(a.createdAt));
  });

  constructor() {
    addIcons({ add, trash });
  }

  ngOnInit(): Promise<void> {
    return this.stromService.initialize();
  }

  stari(strom: Strom): string {
    return popisStari(strom.datumVysadby, formatDate(new Date()));
  }

  datumVysadby(strom: Strom): string {
    const [rok, mesic, den] = strom.datumVysadby.split('-').map(Number);
    return `${den}. ${mesic}. ${rok}`;
  }

  onHledat(event: CustomEvent<{ value?: string | null }>): void {
    this.hledat.set(event.detail.value ?? '');
  }

  vybratDruh(druh: DruhStromu | null): void {
    // Opětovné ťuknutí na vybraný druh filtr zruší.
    this.vybranyDruh.set(this.aktivniDruh() === druh ? null : druh);
  }

  zrusitFiltr(): void {
    this.hledat.set('');
    this.vybranyDruh.set(null);
  }

  async pridat(): Promise<void> {
    await this.dialogy.pridat();
  }

  async smazat(strom: Strom, sliding: IonItemSliding): Promise<void> {
    await sliding.close();
    await this.dialogy.smazat(strom);
  }

  otevritDetail(strom: Strom): Promise<void> {
    return this.dialogy.detail(strom);
  }
}

function textProHledani(strom: Strom): string {
  return [strom.druh, strom.odruda, strom.podnoz, strom.poznamka].filter(Boolean).join(' ');
}

/** Malá písmena a bez diakritiky, aby „hrusen“ našlo „Hrušeň“. */
function normalizovat(text: string): string {
  return text.toLocaleLowerCase('cs').normalize('NFD').replace(/[̀-ͯ]/g, '');
}
