import type { AfterViewInit, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, close, contractOutline, qrCodeOutline, remove } from 'ionicons/icons';

import { UcetTlacitkoComponent } from '../components/ucet-tlacitko/ucet-tlacitko.component';
import { VyberSaduComponent } from '../components/vyber-sadu/vyber-sadu.component';
import { VYCHOZI_ROZMERY_SADU } from '../models/sad';
import type { Pozice, Strom } from '../models/strom';
import { BARVY_DRUHU, BARVY_STAVU, DRUHY_STROMU, STAVY_STROMU } from '../models/strom';
import { SadService } from '../services/sad.service';
import { StromDialogyService } from '../services/strom-dialogy.service';
import { StromService } from '../services/strom.service';

/** Kolik pixelů „světa“ odpovídá jednomu metru při měřítku 1. */
const PX_NA_METR = 20;
/** Obdélníček stromu ve skutečné velikosti (m); na obrazovce se drží v čitelných mezích. */
const STROM_M = { w: 2.6, h: 1.6 };
const STROM_PX = { min: 34, max: 140 };
/** Od této šířky se odrůda vejde přímo do obdélníčku. */
const TEXT_UVNITR_PX = 72;
/** Od kolika pixelů na metr se pod obdélníčkem ukazuje odrůda (jinak by se popisky překrývaly). */
const STITKY_OD_PX_NA_M = 10;
const TOLERANCE_TAPU = 8;
const DLOUHY_STISK_MS = 450;
const MAX_MERITKO = 8;

type BarvitPodle = 'druh' | 'stav';

type Rezim = { typ: 'normalni' } | { typ: 'pridani' } | { typ: 'umisteni'; strom: Strom };

interface Bod {
  x: number;
  y: number;
}

type Gesto =
  | { typ: 'zadne' }
  | { typ: 'cekam'; start: Bod; posun: Bod; stromId: string | null }
  | { typ: 'posun'; start: Bod; posun: Bod }
  | { typ: 'zoom'; vzdalenost: number; meritko: number; stredSvet: Bod }
  | { typ: 'presun'; stromId: string; uchop: Pozice };

@Component({
  selector: 'app-mapa',
  templateUrl: 'mapa.page.html',
  styleUrls: ['mapa.page.scss'],
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonFab,
    IonFabButton,
    IonHeader,
    IonIcon,
    IonTitle,
    IonToolbar,
    UcetTlacitkoComponent,
    VyberSaduComponent,
  ],
})
export class MapaPage implements OnInit, AfterViewInit, OnDestroy {
  readonly stromService = inject(StromService);
  private readonly sadService = inject(SadService);
  private readonly dialogy = inject(StromDialogyService);
  private readonly viewport = viewChild.required<ElementRef<HTMLDivElement>>('viewport');

  // rozměry aktivního sadu v metrech a v pixelech světa
  readonly rozmery = computed(() => this.sadService.aktivniSad() ?? VYCHOZI_ROZMERY_SADU);
  readonly svet = computed(() => ({ w: this.rozmery().sirka * PX_NA_METR, h: this.rozmery().vyska * PX_NA_METR }));
  readonly meritko = signal(1);
  readonly posun = signal<Bod>({ x: 0, y: 0 });
  readonly barvitPodle = signal<BarvitPodle>('druh');
  readonly rezim = signal<Rezim>({ typ: 'normalni' });
  /** Strom, který se právě táhne – jeho dočasná pozice, uloží se až po puštění. */
  readonly presouvany = signal<{ id: string; pozice: Pozice } | null>(null);

  private minMeritko = 0.1;
  private uzivatelHybal = false;
  private gesto: Gesto = { typ: 'zadne' };
  private readonly prsty = new Map<number, Bod>();
  private casovacStisku: ReturnType<typeof setTimeout> | undefined;
  private resizeObserver?: ResizeObserver;
  private viewHotovy = false;

  readonly umisteneStromy = computed(() => this.stromService.stromyAktivnihoSadu().filter((s) => s.pozice));
  readonly neumisteneStromy = computed(() => this.stromService.stromyAktivnihoSadu().filter((s) => !s.pozice));

  readonly transformSadu = computed(() => {
    const { x, y } = this.posun();
    return `translate(${x}px, ${y}px) scale(${this.meritko()})`;
  });

  /** Stromy přepočítané do pixelů obrazovky. */
  readonly zobrazeneStromy = computed(() => {
    const s = this.meritko();
    const { x: tx, y: ty } = this.posun();
    const presun = this.presouvany();
    const w = omezit(STROM_M.w * PX_NA_METR * s, STROM_PX.min, STROM_PX.max);
    const h = (w * STROM_M.h) / STROM_M.w;
    const textUvnitr = w >= TEXT_UVNITR_PX;
    const stitky = !textUvnitr && s * PX_NA_METR >= STITKY_OD_PX_NA_M;

    return this.umisteneStromy().map((strom) => {
      const presouva = presun?.id === strom.id;
      const poz = presouva ? presun.pozice : strom.pozice!;
      return {
        strom,
        presouva,
        left: tx + poz.x * PX_NA_METR * s - w / 2,
        top: ty + poz.y * PX_NA_METR * s - h / 2,
        w,
        h,
        pismo: omezit(w / 6.5, 10, 14),
        barva: this.barva(strom),
        popisek: textUvnitr ? strom.odruda : strom.druh.charAt(0),
        stitek: stitky ? strom.odruda : null,
      };
    });
  });

  readonly legenda = computed(() => {
    const stromy = this.umisteneStromy();
    if (this.barvitPodle() === 'druh') {
      return DRUHY_STROMU.filter((d) => stromy.some((s) => s.druh === d)).map((d) => ({
        nazev: d,
        barva: BARVY_DRUHU[d],
      }));
    }
    return STAVY_STROMU.filter((st) => stromy.some((s) => (s.stav ?? 'Zdravý') === st)).map((st) => ({
      nazev: st,
      barva: BARVY_STAVU[st],
    }));
  });

  readonly napoveda = computed(() => {
    const presun = this.presouvany();
    if (presun) {
      const strom = this.stromService.stromyAktivnihoSadu().find((s) => s.id === presun.id);
      return strom ? `Přesouváte ${strom.druh} ${strom.odruda} – pusťte na novém místě` : null;
    }
    const rezim = this.rezim();
    if (rezim.typ === 'pridani') {
      return 'Klepněte na místo, kam nový strom patří';
    }
    if (rezim.typ === 'umisteni') {
      return `Klepněte, kam patří ${rezim.strom.druh} ${rezim.strom.odruda}`;
    }
    return null;
  });

  constructor() {
    addIcons({ add, close, contractOutline, qrCodeOutline, remove });

    // po přepnutí sadu zrušit rozdělanou akci a ukázat celý nový sad
    effect(() => {
      this.sadService.aktivniSadId();
      this.svet();
      untracked(() => {
        this.rezim.set({ typ: 'normalni' });
        this.uzivatelHybal = false;
        if (this.viewHotovy) {
          this.prizpusobit();
        }
      });
    });
  }

  ngOnInit(): Promise<void> {
    return this.stromService.initialize();
  }

  ngAfterViewInit(): void {
    this.viewHotovy = true;
    // Mapu přizpůsobíme, jakmile má plocha rozměry (záložka může být zrovna skrytá).
    this.resizeObserver = new ResizeObserver(() => {
      if (!this.uzivatelHybal) {
        this.prizpusobit();
      }
    });
    this.resizeObserver.observe(this.viewport().nativeElement);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    clearTimeout(this.casovacStisku);
  }

  // ---------- Ovládací prvky ----------

  prepnoutPridani(): void {
    this.rezim.set(this.rezim().typ === 'normalni' ? { typ: 'pridani' } : { typ: 'normalni' });
  }

  umistitDalsi(): void {
    const strom = this.neumisteneStromy()[0];
    if (strom) {
      this.rezim.set({ typ: 'umisteni', strom });
    }
  }

  zrusitRezim(): void {
    this.rezim.set({ typ: 'normalni' });
  }

  skenovat(): Promise<void> {
    return this.dialogy.skenovat();
  }

  otevritDetail(strom: Strom): Promise<void> {
    return this.dialogy.detail(strom);
  }

  priblizit(faktor: number): void {
    const rect = this.viewport().nativeElement.getBoundingClientRect();
    this.zoomKolem(faktor, { x: rect.width / 2, y: rect.height / 2 });
  }

  /** Celý sad se vejde na obrazovku. */
  prizpusobit(): void {
    const rect = this.viewport().nativeElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return;
    }
    const okraj = 24;
    const svet = this.svet();
    const s = Math.min((rect.width - 2 * okraj) / svet.w, (rect.height - 2 * okraj) / svet.h);
    this.minMeritko = s * 0.6;
    this.meritko.set(s);
    this.posun.set({ x: (rect.width - svet.w * s) / 2, y: (rect.height - svet.h * s) / 2 });
  }

  // ---------- Gesta ----------

  onPointerDown(e: PointerEvent): void {
    try {
      // Tah pokračuje, i když prst sjede mimo plochu. Selhání nevadí – gesto funguje i bez toho.
      this.viewport().nativeElement.setPointerCapture?.(e.pointerId);
    } catch {
      /* ukazatel už není aktivní */
    }
    this.prsty.set(e.pointerId, this.bodVeViewportu(e));

    if (this.prsty.size === 1) {
      const stromEl = (e.target as HTMLElement).closest<HTMLElement>('[data-strom-id]');
      const stromId = stromEl?.dataset['stromId'] ?? null;
      this.gesto = { typ: 'cekam', start: this.bodVeViewportu(e), posun: this.posun(), stromId };

      if (stromId) {
        this.casovacStisku = setTimeout(() => this.zacitPresun(stromId), DLOUHY_STISK_MS);
      }
    } else if (this.prsty.size === 2) {
      clearTimeout(this.casovacStisku);
      if (this.gesto.typ === 'presun') {
        void this.dokoncitPresun();
      }
      const [a, b] = [...this.prsty.values()];
      const stred = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      this.gesto = {
        typ: 'zoom',
        vzdalenost: Math.hypot(a.x - b.x, a.y - b.y),
        meritko: this.meritko(),
        stredSvet: this.naSvet(stred),
      };
    }
  }

  onPointerMove(e: PointerEvent): void {
    if (!this.prsty.has(e.pointerId)) {
      return;
    }
    const bod = this.bodVeViewportu(e);
    this.prsty.set(e.pointerId, bod);
    const g = this.gesto;

    if (g.typ === 'zoom' && this.prsty.size >= 2) {
      const [a, b] = [...this.prsty.values()];
      const stred = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const s = omezit((g.meritko * Math.hypot(a.x - b.x, a.y - b.y)) / g.vzdalenost, this.minMeritko, MAX_MERITKO);
      this.uzivatelHybal = true;
      this.meritko.set(s);
      this.nastavitPosun({ x: stred.x - g.stredSvet.x * s, y: stred.y - g.stredSvet.y * s });
    } else if (g.typ === 'cekam') {
      if (Math.hypot(bod.x - g.start.x, bod.y - g.start.y) > TOLERANCE_TAPU) {
        clearTimeout(this.casovacStisku);
        this.gesto = { typ: 'posun', start: g.start, posun: g.posun };
        this.onPointerMove(e);
      }
    } else if (g.typ === 'posun') {
      this.uzivatelHybal = true;
      this.nastavitPosun({ x: g.posun.x + bod.x - g.start.x, y: g.posun.y + bod.y - g.start.y });
    } else if (g.typ === 'presun') {
      const svet = this.naMetry(this.naSvet(bod));
      this.presouvany.set({
        id: g.stromId,
        pozice: this.omezitDoSadu({ x: svet.x - g.uchop.x, y: svet.y - g.uchop.y }),
      });
    }
  }

  onPointerUp(e: PointerEvent, zruseno = false): void {
    if (!this.prsty.delete(e.pointerId)) {
      return;
    }
    clearTimeout(this.casovacStisku);
    const g = this.gesto;

    if (g.typ === 'presun') {
      void this.dokoncitPresun();
    } else if (g.typ === 'cekam' && !zruseno) {
      void this.tap(g.start, g.stromId);
    }

    if (this.prsty.size === 1 && g.typ === 'zoom') {
      // Z dvou prstů zbyl jeden – plynule pokračujeme v posunu.
      const [zbyly] = [...this.prsty.values()];
      this.gesto = { typ: 'posun', start: zbyly, posun: this.posun() };
    } else if (this.prsty.size === 0) {
      this.gesto = { typ: 'zadne' };
    }
  }

  onWheel(e: WheelEvent): void {
    e.preventDefault();
    this.uzivatelHybal = true;
    this.zoomKolem(Math.exp(-e.deltaY * 0.0015), this.bodVeViewportu(e));
  }

  onKlavesaStromu(e: Event, strom: Strom): void {
    e.preventDefault();
    void this.otevritDetail(strom);
  }

  private async tap(bod: Bod, stromId: string | null): Promise<void> {
    const rezim = this.rezim();

    if (stromId && rezim.typ !== 'umisteni') {
      const strom = this.stromService.stromyAktivnihoSadu().find((s) => s.id === stromId);
      if (strom) {
        await this.otevritDetail(strom);
      }
      return;
    }

    const pozice = this.naMetry(this.naSvet(bod));
    const { sirka, vyska } = this.rozmery();
    if (pozice.x < 0 || pozice.y < 0 || pozice.x > sirka || pozice.y > vyska) {
      return; // Klepnutí mimo sad.
    }
    const zaokrouhlena = zaokrouhlit(pozice);
    this.rezim.set({ typ: 'normalni' });

    if (rezim.typ === 'umisteni') {
      await this.stromService.update({ ...rezim.strom, pozice: zaokrouhlena });
      await vibrovat(ImpactStyle.Light);
      return;
    }
    await this.dialogy.pridat(zaokrouhlena);
  }

  private zacitPresun(stromId: string): void {
    const g = this.gesto;
    const strom = this.stromService.stromyAktivnihoSadu().find((s) => s.id === stromId);
    if (g.typ !== 'cekam' || !strom?.pozice) {
      return;
    }
    const svet = this.naMetry(this.naSvet(g.start));
    this.gesto = { typ: 'presun', stromId, uchop: { x: svet.x - strom.pozice.x, y: svet.y - strom.pozice.y } };
    this.presouvany.set({ id: stromId, pozice: strom.pozice });
    void vibrovat(ImpactStyle.Medium);
  }

  private async dokoncitPresun(): Promise<void> {
    const presun = this.presouvany();
    this.presouvany.set(null);
    this.gesto = { typ: 'zadne' };
    const strom = presun && this.stromService.stromyAktivnihoSadu().find((s) => s.id === presun.id);
    if (presun && strom) {
      await this.stromService.update({ ...strom, pozice: zaokrouhlit(presun.pozice) });
      await vibrovat(ImpactStyle.Light);
    }
  }

  // ---------- Přepočty souřadnic ----------

  private zoomKolem(faktor: number, bod: Bod): void {
    const svet = this.naSvet(bod);
    const s = omezit(this.meritko() * faktor, this.minMeritko, MAX_MERITKO);
    this.uzivatelHybal = true;
    this.meritko.set(s);
    this.nastavitPosun({ x: bod.x - svet.x * s, y: bod.y - svet.y * s });
  }

  /** Posun omezený tak, aby z sadu vždy zůstal kus vidět. */
  private nastavitPosun(p: Bod): void {
    const rect = this.viewport().nativeElement.getBoundingClientRect();
    const s = this.meritko();
    const svet = this.svet();
    const okraj = 80;
    this.posun.set({
      x: omezit(p.x, okraj - svet.w * s, rect.width - okraj),
      y: omezit(p.y, okraj - svet.h * s, rect.height - okraj),
    });
  }

  private bodVeViewportu(e: { clientX: number; clientY: number }): Bod {
    const rect = this.viewport().nativeElement.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  /** Bod obrazovky → pixely světa. */
  private naSvet(bod: Bod): Bod {
    const s = this.meritko();
    const { x, y } = this.posun();
    return { x: (bod.x - x) / s, y: (bod.y - y) / s };
  }

  private naMetry(svet: Bod): Pozice {
    return { x: svet.x / PX_NA_METR, y: svet.y / PX_NA_METR };
  }

  private omezitDoSadu(p: Pozice): Pozice {
    const { sirka, vyska } = this.rozmery();
    return { x: omezit(p.x, 0, sirka), y: omezit(p.y, 0, vyska) };
  }

  private barva(strom: Strom): string {
    return this.barvitPodle() === 'druh' ? BARVY_DRUHU[strom.druh] : BARVY_STAVU[strom.stav ?? 'Zdravý'];
  }
}

function omezit(hodnota: number, min: number, max: number): number {
  return Math.min(Math.max(hodnota, min), max);
}

/** Na 10 cm – víc přesnosti z prstu stejně nedostaneme. */
function zaokrouhlit(p: Pozice): Pozice {
  return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
}

async function vibrovat(styl: ImpactStyle): Promise<void> {
  try {
    await Haptics.impact({ style: styl });
  } catch {
    // Zařízení bez vibrací – nevadí.
  }
}
