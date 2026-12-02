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
  locationOutline,
  partlySunnyOutline,
  rainyOutline,
  refreshOutline,
  snowOutline,
  sunnyOutline,
  thunderstormOutline,
} from 'ionicons/icons';

import type { Predpoved } from '../../models/pocasi';
import type { Poloha } from '../../models/sad';
import { ChybaPocasi, PocasiService } from '../../services/pocasi.service';
import { formatDate } from '../../utils/datum';
import { kdy, najitMraz, stupne, zkratkaDne } from '../../utils/pocasi';

@Component({
  selector: 'app-pocasi-karta',
  templateUrl: './pocasi-karta.component.html',
  styleUrls: ['./pocasi-karta.component.scss'],
  imports: [IonButton, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonIcon, IonSkeletonText],
})
export class PocasiKartaComponent {
  private readonly pocasiService = inject(PocasiService);

  readonly poloha = input<Poloha | null>(null);
  // klik na „Nastavit polohu“ - otevře úpravu sadu
  readonly nastavitPolohu = output();

  readonly predpoved = signal<Predpoved | null>(null);
  readonly nacitam = signal(false);
  readonly chyba = signal<string | null>(null);
  readonly dnes = formatDate(new Date());
  readonly stupne = stupne;

  // „Mráz −3 °C ve čtvrtek - chraňte květy“
  readonly varovani = computed(() => {
    const mraz = najitMraz(this.predpoved()?.dny ?? []);
    return mraz ? `Mráz ${stupne(mraz.teplota)} °C ${kdy(mraz.den.datum, this.dnes)} - chraňte květy` : null;
  });

  constructor() {
    addIcons({
      cloudOutline,
      cloudyOutline,
      cloudOfflineOutline,
      locationOutline,
      partlySunnyOutline,
      rainyOutline,
      refreshOutline,
      snowOutline,
      sunnyOutline,
      thunderstormOutline,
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
