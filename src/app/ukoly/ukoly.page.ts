import { NgTemplateOutlet } from '@angular/common';
import type { OnInit } from '@angular/core';
import { Component, computed, inject, signal } from '@angular/core';
import {
  IonButton,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonListHeader,
  IonSegment,
  IonSegmentButton,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  add,
  basketOutline,
  checkmarkCircle,
  cutOutline,
  ellipseOutline,
  ellipsisHorizontalCircleOutline,
  flaskOutline,
  flowerOutline,
  medkitOutline,
  repeatOutline,
  trash,
  waterOutline,
} from 'ionicons/icons';

import { BezSaduComponent } from '../components/bez-sadu/bez-sadu.component';
import { HlavickaComponent } from '../components/hlavicka/hlavicka.component';
import { KostraSeznamuComponent } from '../components/kostra-seznamu/kostra-seznamu.component';
import { PrazdnyStavComponent } from '../components/prazdny-stav/prazdny-stav.component';
import type { Ukol } from '../models/ukol';
import { VZHLED_TYPU } from '../models/ukol';
import type { Zaznam } from '../models/zaznam';
import { SadService } from '../services/sad.service';
import { StromService } from '../services/strom.service';
import { UkolDialogyService } from '../services/ukol-dialogy.service';
import { UkolService } from '../services/ukol.service';
import { ZaznamDialogyService } from '../services/zaznam-dialogy.service';
import { ZaznamService } from '../services/zaznam.service';
import { ceskeDatum, formatDate } from '../utils/datum';
import { popisOpakovani } from '../utils/opakovani';
import { popisyStromu } from '../utils/popis-stromu';
import { popisTerminu, rozdelitPodleTerminu } from '../utils/terminy';
import { podleMesicu, shrnutiZaznamu } from '../utils/zaznamy';

type Zalozka = 'nadchazejici' | 'hotove' | 'denik';
const ZALOZKY: readonly Zalozka[] = ['nadchazejici', 'hotove', 'denik'];

@Component({
  selector: 'app-ukoly',
  templateUrl: 'ukoly.page.html',
  styleUrls: ['ukoly.page.scss'],
  imports: [
    BezSaduComponent,
    HlavickaComponent,
    NgTemplateOutlet,
    IonButton,
    IonContent,
    IonFab,
    IonFabButton,
    IonHeader,
    IonIcon,
    IonItem,
    IonItemOption,
    IonItemOptions,
    IonItemSliding,
    IonLabel,
    IonList,
    IonListHeader,
    IonSegment,
    IonSegmentButton,
    IonToolbar,
    KostraSeznamuComponent,
    PrazdnyStavComponent,
  ],
})
export class UkolyPage implements OnInit {
  readonly ukolService = inject(UkolService);
  readonly sadService = inject(SadService);
  private readonly stromService = inject(StromService);
  private readonly dialogy = inject(UkolDialogyService);
  readonly zaznamService = inject(ZaznamService);
  private readonly zaznamDialogy = inject(ZaznamDialogyService);

  readonly dnes = formatDate(new Date());
  readonly zalozka = signal<Zalozka>('nadchazejici');

  readonly skupiny = computed(() => rozdelitPodleTerminu(this.ukolService.ukolyAktivnihoSadu(), this.dnes));

  // naposledy dokončené nahoře
  readonly hotove = computed(() =>
    this.ukolService
      .ukolyAktivnihoSadu()
      .filter((ukol) => ukol.hotovo)
      .sort((a, b) => (b.hotovoDne ?? '').localeCompare(a.hotovoDne ?? '') || b.termin.localeCompare(a.termin)),
  );

  readonly denik = computed(() => podleMesicu(this.zaznamService.zaznamyAktivnihoSadu()));

  private readonly nazvyStromu = computed(() => popisyStromu(this.stromService.stromy()));

  constructor() {
    addIcons({
      add,
      basketOutline,
      checkmarkCircle,
      cutOutline,
      ellipseOutline,
      ellipsisHorizontalCircleOutline,
      flaskOutline,
      flowerOutline,
      medkitOutline,
      repeatOutline,
      trash,
      waterOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await Promise.all([this.ukolService.initialize(), this.stromService.initialize(), this.zaznamService.initialize()]);
  }

  onZalozka(event: CustomEvent<{ value?: string | number }>): void {
    const zalozka = ZALOZKY.find((z) => z === event.detail.value);
    this.zalozka.set(zalozka ?? 'nadchazejici');
  }

  nazevStromu(polozka: Ukol | Zaznam): string {
    return (polozka.stromId && this.nazvyStromu().get(polozka.stromId)) || 'Celý sad';
  }

  opakovani(ukol: Ukol): string {
    return ukol.opakovani ? popisOpakovani(ukol.opakovani) : '';
  }

  vzhledZaznamu(zaznam: Zaznam): { ikona: string; barva: string } {
    return VZHLED_TYPU[zaznam.typ];
  }

  popisZaznamu(zaznam: Zaznam): string {
    return shrnutiZaznamu(zaznam);
  }

  // rok je v nadpisu měsíce, takže stačí „dnes“, „včera“ nebo „12. 7.“
  datumZaznamu(zaznam: Zaznam): string {
    return popisTerminu(zaznam.datum, this.dnes);
  }

  async upravitZaznam(zaznam: Zaznam): Promise<void> {
    await this.zaznamDialogy.upravit(zaznam);
  }

  async smazatZaznam(zaznam: Zaznam, sliding: IonItemSliding): Promise<void> {
    await sliding.close();
    await this.zaznamDialogy.smazat(zaznam);
  }

  vzhledTypu(ukol: Ukol): { ikona: string; barva: string } {
    return VZHLED_TYPU[ukol.typ];
  }

  termin(ukol: Ukol): string {
    return popisTerminu(ukol.termin, this.dnes);
  }

  hotovoDne(ukol: Ukol): string {
    return ukol.hotovoDne ? ceskeDatum(ukol.hotovoDne) : '';
  }

  prepnout(event: Event, ukol: Ukol): Promise<void> {
    // klepnutí na kroužek nemá otevřít úkol
    event.stopPropagation();
    return this.dialogy.prepnoutHotovo(ukol);
  }

  // tlačítko + přidává podle toho, co je zrovna vidět
  async pridat(): Promise<void> {
    if (this.zalozka() === 'denik') {
      await this.zaznamDialogy.pridat();
    } else {
      await this.dialogy.pridat();
    }
  }

  async upravit(ukol: Ukol): Promise<void> {
    await this.dialogy.upravit(ukol);
  }

  async smazat(ukol: Ukol, sliding: IonItemSliding): Promise<void> {
    await sliding.close();
    await this.dialogy.smazat(ukol);
  }
}
