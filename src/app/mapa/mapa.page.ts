import type { AfterViewInit, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { IonButton, IonContent, IonFab, IonFabButton, IonHeader, IonIcon, IonSkeletonText } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  add,
  checkmark,
  chevronDown,
  chevronUp,
  close,
  contractOutline,
  qrCodeOutline,
  remove,
  resizeOutline,
} from 'ionicons/icons';

import { BezSaduComponent } from '../components/bez-sadu/bez-sadu.component';
import { HlavickaComponent } from '../components/hlavicka/hlavicka.component';
import { PrazdnyStavComponent } from '../components/prazdny-stav/prazdny-stav.component';
import { ROZMER_SADU, VYCHOZI_ROZMERY_SADU, popisRozmeru } from '../models/sad';
import type { Pozice, Strom } from '../models/strom';
import { BARVY_DRUHU, BARVY_STAVU, DRUHY_STROMU, STAVY_STROMU } from '../models/strom';
import { SadService } from '../services/sad.service';
import { StromDialogyService } from '../services/strom-dialogy.service';
import { StromService } from '../services/strom.service';
import { formatDate } from '../utils/datum';
import { prumerKoruny } from '../utils/koruna';
import { popisStromu, titulekStromu } from '../utils/popis-stromu';

/** Kolik pixelů „světa“ odpovídá jednomu metru při měřítku 1. */
const PX_NA_METR = 20;
// Původní obdélníčky (strom jako dlaždice s textem uvnitř) - nahrazené korunami:
// /** Obdélníček stromu ve skutečné velikosti (m); na obrazovce se drží v čitelných mezích. */
// const STROM_M = { w: 2.6, h: 1.6 };
// const STROM_PX = { min: 34, max: 140 };
// /** Od této šířky se odrůda vejde přímo do obdélníčku. */
// const TEXT_UVNITR_PX = 72;

/** Šířka ikony stromu na obrazovce: podle velikosti koruny (roste se stářím), ale ne menší, než se dá trefit prstem. */
const STROM_IKONA_PX = { min: 30, max: 160 };
/** Ikona je trochu užší než skutečná koruna, ať se sousední stromy v řadě nepřekrývají. */
const IKONA_KORUNY = 0.9;
/** Ikona je vyšší než široká (koruna + kmen). */
const IKONA_POMER = 1.2;
/** Kde v ikoně je pata kmene (0-1 od shora) - ta stojí přesně na místě stromu. */
const IKONA_PATA = 0.94;
/** Od kolika pixelů na metr se pod stromem ukazuje název (jinak by se popisky překrývaly). */
const STITKY_OD_PX_NA_M = 10;
const TOLERANCE_TAPU = 8;
const DLOUHY_STISK_MS = 450;
const MAX_MERITKO = 8;
// popisky mřížky aspoň takhle daleko od sebe (px), jinak se přeskakuje
const POPISKY_MIN_PX = 36;
// délky měřítka, ze kterých se vybírá to, co se vejde do ~100 px
const DELKY_MERITKA_M = [1, 2, 5, 10, 20, 50, 100];
const MERITKO_MAX_PX = 100;

type BarvitPodle = 'druh' | 'stav';

type Rezim = { typ: 'normalni' } | { typ: 'pridani' } | { typ: 'umisteni'; strom: Strom } | { typ: 'rozmery' };

// za který úchyt se sad zvětšuje: pravý okraj, spodní okraj, roh
type SmerUchytu = 'x' | 'y' | 'xy';

interface Rozmery {
  sirka: number;
  vyska: number;
}

interface Bod {
  x: number;
  y: number;
}

type Gesto =
  | { typ: 'zadne' }
  | { typ: 'cekam'; start: Bod; posun: Bod; stromId: string | null }
  | { typ: 'posun'; start: Bod; posun: Bod }
  | { typ: 'zoom'; vzdalenost: number; meritko: number; stredSvet: Bod }
  | { typ: 'presun'; stromId: string; uchop: Pozice }
  | { typ: 'rozmer'; smer: SmerUchytu };

@Component({
  selector: 'app-mapa',
  templateUrl: 'mapa.page.html',
  styleUrls: ['mapa.page.scss'],
  imports: [
    BezSaduComponent,
    HlavickaComponent,
    IonButton,
    IonContent,
    IonFab,
    IonFabButton,
    IonHeader,
    IonIcon,
    IonSkeletonText,
    PrazdnyStavComponent,
  ],
})
export class MapaPage implements OnInit, AfterViewInit, OnDestroy {
  readonly stromService = inject(StromService);
  private readonly sadService = inject(SadService);
  private readonly dialogy = inject(StromDialogyService);
  private readonly viewport = viewChild.required<ElementRef<HTMLDivElement>>('viewport');

  readonly bezSadu = computed(() => this.sadService.bezSadu());
  // při načítání po startu ještě nevíme, jestli sad je - mapu neukazovat ani výzvu
  readonly maSad = computed(() => this.sadService.maSad());

  // rozměry při tažení za úchyty - uloží se až tlačítkem Uložit
  readonly nahledRozmeru = signal<Rozmery | null>(null);

  // rozměry aktivního sadu v metrech a v pixelech světa
  readonly rozmery = computed<Rozmery>(
    () => this.nahledRozmeru() ?? this.sadService.aktivniSad() ?? VYCHOZI_ROZMERY_SADU,
  );
  readonly svet = computed(() => ({ w: this.rozmery().sirka * PX_NA_METR, h: this.rozmery().vyska * PX_NA_METR }));
  readonly meritko = signal(1);
  readonly posun = signal<Bod>({ x: 0, y: 0 });
  readonly barvitPodle = signal<BarvitPodle>('druh');
  readonly rezim = signal<Rezim>({ typ: 'normalni' });
  // strom s otevřeným detailem - na mapě je zvýrazněný
  readonly vybranyId = signal<string | null>(null);
  readonly legendaOtevrena = signal(true);
  /** Strom, který se právě táhne - jeho dočasná pozice, uloží se až po puštění. */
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

  // výzva přes mapu, dokud v sadu nic nestojí (při přidávání se schová, ať nepřekáží)
  readonly prazdnySad = computed(
    () => this.stromService.initialized() && this.umisteneStromy().length === 0 && this.rezim().typ === 'normalni',
  );

  // sad nejde zmenšit tak, aby stromy zůstaly venku
  readonly minRozmery = computed<Rozmery>(() => {
    const stromy = this.umisteneStromy();
    const nahoru = (m: number): number => Math.max(ROZMER_SADU.min, Math.ceil(m * 2) / 2);
    return {
      sirka: nahoru(Math.max(0, ...stromy.map((s) => s.pozice!.x))),
      vyska: nahoru(Math.max(0, ...stromy.map((s) => s.pozice!.y))),
    };
  });

  // úchyty na pravém a spodním okraji a v rohu (v pixelech obrazovky)
  readonly uchyty = computed(() => {
    if (this.rezim().typ !== 'rozmery') {
      return [];
    }
    const s = this.meritko();
    const { x, y } = this.posun();
    const w = this.svet().w * s;
    const h = this.svet().h * s;
    const uchyty: { smer: SmerUchytu; left: number; top: number; popis: string }[] = [
      { smer: 'x', left: x + w, top: y + h / 2, popis: 'Táhnout pro změnu šířky' },
      { smer: 'y', left: x + w / 2, top: y + h, popis: 'Táhnout pro změnu výšky' },
      { smer: 'xy', left: x + w, top: y + h, popis: 'Táhnout pro změnu šířky i výšky' },
    ];
    return uchyty;
  });

  readonly popisRozmeru = computed(() => popisRozmeru(this.rozmery()));
  readonly transformSadu = computed(() => {
    const { x, y } = this.posun();
    return `translate(${x}px, ${y}px) scale(${this.meritko()})`;
  });

  /** Stromy přepočítané do pixelů obrazovky. */
  readonly zobrazeneStromy = computed(() => {
    const s = this.meritko();
    const { x: tx, y: ty } = this.posun();
    const presun = this.presouvany();
    const stitky = s * PX_NA_METR >= STITKY_OD_PX_NA_M;
    const dnes = formatDate(new Date());

    return this.umisteneStromy().map((strom) => {
      const presouva = presun?.id === strom.id;
      const poz = presouva ? presun.pozice : strom.pozice!;
      const w = omezit(
        prumerKoruny(strom, dnes) * IKONA_KORUNY * PX_NA_METR * s,
        STROM_IKONA_PX.min,
        STROM_IKONA_PX.max,
      );
      const h = w * IKONA_POMER;
      return {
        strom,
        presouva,
        left: tx + poz.x * PX_NA_METR * s - w / 2,
        top: ty + poz.y * PX_NA_METR * s - h * IKONA_PATA,
        w,
        h,
        uschly: strom.stav === 'Uschlý',
        vybrany: this.vybranyId() === strom.id,
        barva: this.barva(strom),
        // číslo stromu (starší data bez čísla: písmeno druhu) a název do štítku pod stromem
        popisek: String(strom.cislo ?? strom.druh.charAt(0)),
        stitek: stitky ? titulekStromu(strom) : null,
        popis: popisStromu(strom),
      };
    });
  });

  // čísla metrů podél horního a levého okraje sadu, po 5 m (při oddálení řidčeji)
  readonly popiskyMrizky = computed(() => {
    const pxNaM = PX_NA_METR * this.meritko();
    const krok = [5, 10, 20, 50, 100].find((k) => k * pxNaM >= POPISKY_MIN_PX) ?? 100;
    const { x, y } = this.posun();
    const { sirka, vyska } = this.rozmery();
    const metry = (delka: number): number[] =>
      Array.from({ length: Math.floor(delka / krok) }, (_, i) => (i + 1) * krok).filter((m) => m < delka);
    return {
      x: metry(sirka).map((m) => ({ m, left: x + m * pxNaM, top: y })),
      y: metry(vyska).map((m) => ({ m, left: x, top: y + m * pxNaM })),
    };
  });

  // úsečka měřítka v rohu - nejdelší „hezká“ délka, která se vejde
  readonly meritkoMapy = computed(() => {
    const pxNaM = PX_NA_METR * this.meritko();
    const metru = [...DELKY_MERITKA_M].reverse().find((m) => m * pxNaM <= MERITKO_MAX_PX) ?? DELKY_MERITKA_M[0];
    return { metru, px: Math.round(metru * pxNaM) };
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
      return strom ? `Přesouváte ${popisStromu(strom)} - pusťte na novém místě` : null;
    }
    const rezim = this.rezim();
    if (rezim.typ === 'pridani') {
      return 'Klepněte na místo, kam nový strom patří';
    }
    if (rezim.typ === 'umisteni') {
      return `Klepněte, kam patří ${popisStromu(rezim.strom)}`;
    }
    return null;
  });

  constructor() {
    addIcons({
      add,
      checkmark,
      chevronDown,
      chevronUp,
      close,
      contractOutline,
      qrCodeOutline,
      remove,
      resizeOutline,
    });

    // po přepnutí sadu nebo změně rozměrů zrušit rozdělanou akci a ukázat celý sad
    effect(() => {
      const sad = this.sadService.aktivniSad();
      void [sad?.id, sad?.sirka, sad?.vyska];
      untracked(() => {
        this.rezim.set({ typ: 'normalni' });
        this.nahledRozmeru.set(null);
        this.uzivatelHybal = false;
        if (this.viewHotovy) {
          this.prizpusobit();
        }
      });
    });
  }

  // karta prázdného sadu se objeví až po načtení stromů - sad pak posuneme nad ni
  private readonly poZmeneKarty = effect(() => {
    this.prazdnySad();
    untracked(() => {
      if (this.viewHotovy && !this.uzivatelHybal) {
        this.prizpusobit();
      }
    });
  });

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
    this.nahledRozmeru.set(null);
  }

  zacitZmenuRozmeru(): void {
    const { sirka, vyska } = this.rozmery();
    this.nahledRozmeru.set({ sirka, vyska });
    this.rezim.set({ typ: 'rozmery' });
    this.prizpusobit();
  }

  async ulozitRozmery(): Promise<void> {
    const sad = this.sadService.aktivniSad();
    const nahled = this.nahledRozmeru();
    if (!sad || !nahled || (nahled.sirka === sad.sirka && nahled.vyska === sad.vyska)) {
      this.zrusitRezim();
      return;
    }
    // změna v sadu sama přepne režim zpět a mapu přizpůsobí (effect výše)
    await this.sadService.update({ ...sad, ...nahled });
    await vibrovat(ImpactStyle.Light);
  }

  skenovat(): Promise<void> {
    return this.dialogy.skenovat();
  }

  async otevritDetail(strom: Strom): Promise<void> {
    this.vybranyId.set(strom.id);
    try {
      await this.dialogy.detail(strom);
    } finally {
      this.vybranyId.set(null);
    }
  }

  prepnoutLegendu(): void {
    this.legendaOtevrena.update((otevrena) => !otevrena);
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
    // nahoře je přepínač (a případně lišta s nápovědou), vpravo tlačítka, dole legenda - sad dáme mezi ně
    const meniRozmery = this.rezim().typ === 'rozmery';
    const lista = this.napoveda() || this.neumisteneStromy().length || meniRozmery;
    const nahore = Math.min(meniRozmery ? 150 : lista ? 124 : 72, rect.height / 3);
    // dole je buď legenda, nebo vyšší karta prázdného sadu
    const dole = this.prazdnySad() ? Math.min(250, rect.height / 3) : 68;
    const okraj = { vlevo: 20, vpravo: 76, nahore, dole };
    const svet = this.svet();
    const misto = {
      w: rect.width - okraj.vlevo - okraj.vpravo,
      h: Math.max(rect.height - okraj.nahore - okraj.dole, rect.height / 3),
    };
    // při změně rozměrů menší a v levém horním rohu, ať je kam táhnout
    const s = Math.min(misto.w / svet.w, misto.h / svet.h) * (meniRozmery ? 0.7 : 1);
    this.minMeritko = s * 0.5;
    this.meritko.set(s);
    this.posun.set({
      x: okraj.vlevo + (meniRozmery ? 12 : (misto.w - svet.w * s) / 2),
      y: okraj.nahore + (meniRozmery ? 12 : (misto.h - svet.h * s) / 2),
    });
  }

  // ---------- Gesta ----------

  onPointerDown(e: PointerEvent): void {
    try {
      // Tah pokračuje, i když prst sjede mimo plochu. Selhání nevadí - gesto funguje i bez toho.
      this.viewport().nativeElement.setPointerCapture?.(e.pointerId);
    } catch {
      /* ukazatel už není aktivní */
    }
    this.prsty.set(e.pointerId, this.bodVeViewportu(e));

    if (this.prsty.size === 1) {
      const uchop = (e.target as HTMLElement).closest<HTMLElement>('[data-uchop]')?.dataset['uchop'];
      if (uchop) {
        this.gesto = { typ: 'rozmer', smer: uchop as SmerUchytu };
        return;
      }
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
    } else if (g.typ === 'rozmer') {
      this.tahnoutRozmer(g.smer, this.naMetry(this.naSvet(bod)));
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
      // Z dvou prstů zbyl jeden - plynule pokračujeme v posunu.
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
    if (rezim.typ === 'rozmery') {
      return; // při změně rozměrů se klepnutím nic nepřidává
    }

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

  // nový rozměr podle prstu, po půl metru a ne menší, než kde stojí stromy
  private tahnoutRozmer(smer: SmerUchytu, m: Pozice): void {
    const min = this.minRozmery();
    const puvodni = this.rozmery();
    const novy = (hodnota: number, minimum: number): number =>
      omezit(Math.round(hodnota * 2) / 2, minimum, ROZMER_SADU.max);
    this.nahledRozmeru.set({
      sirka: smer === 'y' ? puvodni.sirka : novy(m.x, min.sirka),
      vyska: smer === 'x' ? puvodni.vyska : novy(m.y, min.vyska),
    });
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

/** Na 10 cm - víc přesnosti z prstu stejně nedostaneme. */
function zaokrouhlit(p: Pozice): Pozice {
  return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
}

async function vibrovat(styl: ImpactStyle): Promise<void> {
  try {
    await Haptics.impact({ style: styl });
  } catch {
    // Zařízení bez vibrací - nevadí.
  }
}
