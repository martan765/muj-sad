import type { OnInit } from '@angular/core';
import { Component, computed, inject, signal } from '@angular/core';
import {
  IonButton,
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
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, leafOutline, trash } from 'ionicons/icons';

import type { DruhStromu, Strom } from '../models/strom';
import { BARVY_DRUHU, DRUHY_STROMU } from '../models/strom';
import { PridaniStromuService } from '../services/pridani-stromu.service';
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
    IonButton,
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
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class StromyPage implements OnInit {
  readonly stromService = inject(StromService);
  private readonly pridaniStromu = inject(PridaniStromuService);
  private readonly toastController = inject(ToastController);

  readonly barvy = BARVY_DRUHU;
  readonly hledat = signal('');
  readonly vybranyDruh = signal<DruhStromu | null>(null);

  /** Čipy pro filtr – jen druhy, které v sadu opravdu jsou, v pořadí ze seznamu druhů. */
  readonly filtry = computed<FiltrDruhu[]>(() => {
    const stromy = this.stromService.stromy();
    const druhy = DRUHY_STROMU.map((druh) => ({
      druh,
      pocet: stromy.filter((strom) => strom.druh === druh).length,
    })).filter((filtr) => filtr.pocet > 0);

    return [{ druh: null, pocet: stromy.length }, ...druhy];
  });

  readonly viditelneStromy = computed(() => {
    const hledat = normalizovat(this.hledat().trim());
    const druh = this.vybranyDruh();

    return this.stromService
      .stromy()
      .filter((strom) => !druh || strom.druh === druh)
      .filter((strom) => !hledat || normalizovat(textProHledani(strom)).includes(hledat))
      .sort((a, b) => b.datumVysadby.localeCompare(a.datumVysadby) || b.createdAt.localeCompare(a.createdAt));
  });

  constructor() {
    addIcons({ add, leafOutline, trash });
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
    this.vybranyDruh.set(this.vybranyDruh() === druh ? null : druh);
  }

  async pridat(): Promise<void> {
    await this.pridaniStromu.otevritFormular();
  }

  async smazat(strom: Strom, sliding: IonItemSliding): Promise<void> {
    await sliding.close();
    await this.stromService.remove(strom.id);

    // Když smažeme poslední strom vybraného druhu, vrátíme filtr na „Vše“.
    if (this.vybranyDruh() && !this.stromService.stromy().some((s) => s.druh === this.vybranyDruh())) {
      this.vybranyDruh.set(null);
    }

    const toast = await this.toastController.create({
      message: `Smazáno: ${strom.druh} ${strom.odruda}`,
      duration: 4000,
      position: 'bottom',
      positionAnchor: 'tab-bar',
      buttons: [{ text: 'Vrátit', role: 'undo' }],
    });
    await toast.present();

    const { role } = await toast.onDidDismiss();
    if (role === 'undo') {
      await this.stromService.add(strom);
    }
  }
}

function textProHledani(strom: Strom): string {
  return [strom.druh, strom.odruda, strom.podnoz, strom.poznamka].filter(Boolean).join(' ');
}

/** Malá písmena a bez diakritiky, aby „hrusen“ našlo „Hrušeň“. */
function normalizovat(text: string): string {
  return text.toLocaleLowerCase('cs').normalize('NFD').replace(/[̀-ͯ]/g, '');
}
