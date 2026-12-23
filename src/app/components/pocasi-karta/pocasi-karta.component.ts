import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import {
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonIcon,
  IonSkeletonText,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  cloudOutline,
  cloudyOutline,
  cloudOfflineOutline,
  leafOutline,
  locationOutline,
  partlySunnyOutline,
  rainyOutline,
  refreshOutline,
  snowOutline,
  sunnyOutline,
  thunderstormOutline,
  waterOutline,
} from 'ionicons/icons';

import type { Predpoved } from '../../models/pocasi';
import type { Poloha } from '../../models/sad';
import type { Strom } from '../../models/strom';
import { ChybaPocasi, PocasiService } from '../../services/pocasi.service';
import { formatDate } from '../../utils/datum';
import { stupne, zkratkaDne } from '../../utils/pocasi';
import type { DruhVarovani, Varovani } from '../../utils/rady-pocasi';
import { cislo, srazkyZaTyden, varovaniMrazu, varovaniStrupovitosti, varovaniSucha } from '../../utils/rady-pocasi';

const IKONY_VAROVANI: Record<DruhVarovani, string> = {
  mraz: 'snow-outline',
  strupovitost: 'leaf-outline',
  sucho: 'water-outline',
};

@Component({
  selector: 'app-pocasi-karta',
  templateUrl: './pocasi-karta.component.html',
  styleUrls: ['./pocasi-karta.component.scss'],
  imports: [IonButton, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonIcon, IonSkeletonText],
})
export class PocasiKartaComponent {
  private readonly pocasiService = inject(PocasiService);

  readonly poloha = input<Poloha | null>(null);
  // stromy sadu - podle druhů se pozná, co zrovna kvete a jestli hrozí strupovitost
  readonly stromy = input<Strom[]>([]);
  // datum posledního postřiku v sadu
  readonly posledniPostrik = input<string | null>(null);
  // klik na „Nastavit polohu“ - otevře úpravu sadu
  readonly nastavitPolohu = output();

  readonly predpoved = signal<Predpoved | null>(null);
  readonly nacitam = signal(false);
  readonly chyba = signal<string | null>(null);
  readonly dnes = formatDate(new Date());
  readonly stupne = stupne;
  readonly cislo = cislo;
  readonly ikonyVarovani = IKONY_VAROVANI;

  readonly srazky = computed(() => {
    const p = this.predpoved();
    return p?.minule.length ? srazkyZaTyden(p.minule, p.dny) : null;
  });

  // mráz v květu, strupovitost, sucho - jen to, co se sadu týká
  readonly varovani = computed<Varovani[]>(() => {
    const p = this.predpoved();
    if (!p) {
      return [];
    }
    const stromy = this.stromy();
    const srazky = this.srazky();
    return [
      varovaniMrazu(p.dny, stromy, p.dnes),
      varovaniStrupovitosti(p.hodiny, stromy, new Date(), this.posledniPostrik()),
      srazky ? varovaniSucha(srazky, p.dny, stromy, p.dnes) : null,
    ].filter((v): v is Varovani => v !== null);
  });

  constructor() {
    addIcons({
      cloudOutline,
      cloudyOutline,
      cloudOfflineOutline,
      leafOutline,
      locationOutline,
      partlySunnyOutline,
      rainyOutline,
      refreshOutline,
      snowOutline,
      sunnyOutline,
      thunderstormOutline,
      waterOutline,
    });

    // při změně polohy (jiný sad) načíst předpověď znovu
    effect(() => {
      const poloha = this.poloha();
      untracked(() => void this.nacist(poloha));
    });
  }

  den(datum: string): string {
    return zkratkaDne(datum, this.dnes);
  }

  async nacist(poloha = this.poloha()): Promise<void> {
    this.predpoved.set(null);
    this.chyba.set(null);
    if (!poloha) {
      return;
    }
    this.nacitam.set(true);
    try {
      const predpoved = await this.pocasiService.predpoved(poloha);
      // mezitím mohl uživatel přepnout sad
      if (this.poloha() === poloha) {
        this.predpoved.set(predpoved);
      }
    } catch (error) {
      this.chyba.set(error instanceof ChybaPocasi ? error.message : 'Počasí se nepodařilo načíst.');
    } finally {
      this.nacitam.set(false);
    }
  }
}
