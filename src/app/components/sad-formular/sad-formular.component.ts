import type { OnInit } from '@angular/core';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule, NgModel } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonTextarea,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  add,
  checkmark,
  close,
  locateOutline,
  locationOutline,
  mapOutline,
  remove,
  trashOutline,
} from 'ionicons/icons';

import { LIMITY, stejnyNazev } from '../../models/limity';
import type { Poloha, Sad } from '../../models/sad';
import { ROZMER_SADU, VYCHOZI_ROZMERY_SADU, jePlatnyRozmer, popisPolohy } from '../../models/sad';
import type { NalezeneMisto } from '../../services/mapy-cz.service';
import { MapyCzService } from '../../services/mapy-cz.service';
import { ChybaPolohy, PolohaService } from '../../services/poloha.service';
import { SadService } from '../../services/sad.service';

@Component({
  selector: 'app-sad-formular',
  templateUrl: './sad-formular.component.html',
  styleUrls: ['./sad-formular.component.scss'],
  imports: [
    FormsModule,
    IonButton,
    IonButtons,
    IonContent,
    IonFooter,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonSearchbar,
    IonSelect,
    IonSelectOption,
    IonTextarea,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class SadFormularComponent implements OnInit {
  private readonly modalController = inject(ModalController);
  private readonly toastController = inject(ToastController);
  private readonly polohaService = inject(PolohaService);
  private readonly mapyCz = inject(MapyCzService);
  private readonly sadService = inject(SadService);

  // předává se přes componentProps, když se sad upravuje
  sad?: Sad;

  readonly rozmer = ROZMER_SADU;
  readonly limity = LIMITY;
  readonly chybaNazvu = signal('Vyplňte prosím název sadu.');
  readonly upravuji = signal(false);
  readonly poloha = signal<Poloha | null>(null);
  readonly adresa = signal<string | null>(null);
  // hledání adresy jde jen s klíčem Mapy.cz
  readonly lzeHledat = this.mapyCz.maKlic;
  readonly hledani = signal('');
  readonly nalezeno = signal<NalezeneMisto[]>([]);
  readonly hledamPolohu = signal(false);
  readonly popisPolohy = popisPolohy;
  // id sadu, ze kterého se poloha bere; prázdné = vlastní poloha
  readonly zdrojPolohy = signal('');

  // propojit jde jen se sadem, který má vlastní polohu
  readonly mozneZdroje = computed(() =>
    this.sadService.sady().filter((s) => s.id !== this.sad?.id && s.poloha && !s.polohaZeSadu),
  );
  // když se na tenhle sad odkazují jiné, sám se propojit nemůže (žádné řetězy)
  readonly jeZdrojemProJine = computed(() =>
    this.sadService.sady().some((s) => this.sad && s.polohaZeSadu === this.sad.id),
  );
  readonly vybranyZdroj = computed(() => this.sadService.sady().find((s) => s.id === this.zdrojPolohy()) ?? null);

  private readonly nazevCtrl = viewChild.required('nazevCtrl', { read: NgModel });
  private readonly sirkaCtrl = viewChild.required('sirkaCtrl', { read: NgModel });
  private readonly vyskaCtrl = viewChild.required('vyskaCtrl', { read: NgModel });

  nazev = '';
  sirka: number | null = VYCHOZI_ROZMERY_SADU.sirka;
  vyska: number | null = VYCHOZI_ROZMERY_SADU.vyska;
  poznamka = '';

  constructor() {
    addIcons({ add, checkmark, close, locateOutline, locationOutline, mapOutline, remove, trashOutline });
  }

  ngOnInit(): void {
    if (!this.sad) {
      return;
    }
    this.upravuji.set(true);
    this.nazev = this.sad.nazev;
    this.sirka = this.sad.sirka;
    this.vyska = this.sad.vyska;
    this.poznamka = this.sad.poznamka ?? '';
    this.poloha.set(this.sad.poloha ?? null);
    this.adresa.set(this.sad.adresa ?? null);
    this.zdrojPolohy.set(this.sad.polohaZeSadu ?? '');
  }

  // tlačítka - a + u rozměru, po celých metrech
  zmenit(pole: 'sirka' | 'vyska', krok: number): void {
    const nove = Math.round(Number(this[pole] ?? 0) + krok);
    this[pole] = Math.min(Math.max(nove, ROZMER_SADU.min), ROZMER_SADU.max);
  }

  async pouzitAktualniPolohu(): Promise<void> {
    this.hledamPolohu.set(true);
    try {
      const poloha = await this.polohaService.aktualniPoloha();
      this.poloha.set(poloha);
      // adresa doběhne za chvilku, souřadnice jsou vidět hned
      this.adresa.set(null);
      this.adresa.set(await this.mapyCz.adresaZPolohy(poloha));
    } catch (error) {
      const zprava = error instanceof ChybaPolohy ? error.message : 'Polohu se nepodařilo zjistit.';
      const toast = await this.toastController.create({
        message: zprava,
        icon: 'locate-outline',
        color: 'warning',
        duration: 4000,
        position: 'top',
      });
      await toast.present();
    } finally {
      this.hledamPolohu.set(false);
    }
  }

  onZdrojPolohy(event: CustomEvent<{ value?: string | null }>): void {
    this.zdrojPolohy.set(event.detail.value ?? '');
  }

  async onHledat(event: CustomEvent<{ value?: string | null }>): Promise<void> {
    const text = event.detail.value ?? '';
    this.hledani.set(text);
    const nalezeno = await this.mapyCz.hledat(text);
    // mezitím mohl uživatel psát dál, starší výsledek už neplatí
    if (this.hledani() === text) {
      this.nalezeno.set(nalezeno);
    }
  }

  async vybratNaMape(): Promise<void> {
    // mapa (Leaflet) se načte až tady, ať nezdržuje start aplikace
    const { VyberMistaComponent } = await import('../vyber-mista/vyber-mista.component');
    const modal = await this.modalController.create({
      component: VyberMistaComponent,
      componentProps: { poloha: this.poloha() },
    });
    await modal.present();
    const { data, role } = await modal.onWillDismiss<Poloha>();
    if (role !== 'confirm' || !data) {
      return;
    }
    this.poloha.set(data);
    this.adresa.set(null);
    this.adresa.set(await this.mapyCz.adresaZPolohy(data));
  }

  vybratMisto(misto: NalezeneMisto): void {
    this.poloha.set(misto.poloha);
    this.adresa.set(misto.adresa);
    this.hledani.set('');
    this.nalezeno.set([]);
  }

  smazatPolohu(): void {
    this.poloha.set(null);
    this.adresa.set(null);
  }

  zrusit(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }

  ulozit(): Promise<boolean> | void {
    const nazev = this.nazev.trim();
    const sirka = Number(this.sirka);
    const vyska = Number(this.vyska);
    let chyba = false;

    if (!nazev) {
      this.nazev = '';
      this.chybaNazvu.set('Vyplňte prosím název sadu.');
      this.nazevCtrl().control.markAsTouched();
      chyba = true;
    } else if (this.sadService.sady().some((s) => s.id !== this.sad?.id && stejnyNazev(s.nazev, nazev))) {
      // dva sady se stejným jménem by ve výběru sadu nešly rozlišit
      this.chybaNazvu.set('Sad s tímto názvem už máte.');
      this.nazevCtrl().control.setErrors({ duplicita: true });
      this.nazevCtrl().control.markAsTouched();
      chyba = true;
    }
    // rozsah hlídáme ručně, Angular validátory min/max na ion-input nefungují
    for (const [hodnota, ctrl] of [
      [this.sirka, this.sirkaCtrl()],
      [this.vyska, this.vyskaCtrl()],
    ] as const) {
      if (hodnota === null || !jePlatnyRozmer(Number(hodnota))) {
        ctrl.control.setErrors({ rozsah: true });
        ctrl.control.markAsTouched();
        chyba = true;
      }
    }
    if (chyba) {
      return;
    }

    const poznamka = this.poznamka.trim();
    const zdroj = this.zdrojPolohy();
    const poloha = zdroj ? null : this.poloha();
    const adresa = poloha ? this.adresa() : null;
    const sad: Sad = {
      id: this.sad?.id ?? crypto.randomUUID(),
      nazev,
      sirka,
      vyska,
      ...(poznamka && { poznamka }),
      ...(poloha && { poloha }),
      ...(adresa && { adresa }),
      ...(zdroj && { polohaZeSadu: zdroj }),
      createdAt: this.sad?.createdAt ?? new Date().toISOString(),
    };

    return this.modalController.dismiss(sad, 'confirm');
  }
}
