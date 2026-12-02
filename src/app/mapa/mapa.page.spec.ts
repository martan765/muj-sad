import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { vi } from 'vitest';

import type { Sad } from '../models/sad';
import type { Strom } from '../models/strom';
import { SadService } from '../services/sad.service';
import { StromDialogyService } from '../services/strom-dialogy.service';
import { StromService } from '../services/strom.service';

import { MapaPage } from './mapa.page';

// V jsdom má plocha nulové rozměry, takže mapa zůstane v měřítku 1 bez posunu:
// bod obrazovky (x, y) v pixelech = (x / 20, y / 20) metrů v sadu.
const IDARED: Strom = {
  id: 'idared',
  sadId: 'sad-1',
  druh: 'Jabloň',
  odruda: 'Idared',
  datumVysadby: '2022-04-01',
  pozice: { x: 10, y: 5 },
  createdAt: '2026-11-01T10:00:00.000Z',
};
const SAD: Sad = { id: 'sad-1', nazev: 'Můj sad', sirka: 40, vyska: 30, createdAt: '2026-11-01T10:00:00.000Z' };
const BEZ_MISTA: Strom = { ...IDARED, id: 'bez-mista', odruda: 'Rubín', pozice: undefined };

describe('MapaPage', () => {
  let page: MapaPage;
  let stromy: ReturnType<typeof signal<Strom[]>>;
  let aktivniSad: ReturnType<typeof signal<Sad | null>>;
  let bezSadu: ReturnType<typeof signal<boolean>>;
  const update = vi.fn().mockResolvedValue(undefined);
  const pridat = vi.fn().mockResolvedValue(null);
  const detail = vi.fn().mockResolvedValue(undefined);
  const updateSadu = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    stromy = signal([IDARED, BEZ_MISTA]);
    aktivniSad = signal<Sad | null>(SAD);
    bezSadu = signal(false);
    TestBed.configureTestingModule({
      providers: [
        provideIonicAngular(),
        {
          provide: StromService,
          useValue: {
            stromy,
            stromyAktivnihoSadu: stromy,
            initialized: signal(true),
            initialize: () => Promise.resolve(),
            update,
          },
        },
        {
          provide: SadService,
          useValue: {
            aktivniSad,
            aktivniSadId: signal('sad-1'),
            bezSadu,
            maSad: computed(() => !bezSadu()),
            initialized: signal(true),
            polohaAktivnihoSadu: signal(null),
            update: updateSadu,
            sady: signal([SAD]),
            initialize: () => Promise.resolve(),
          },
        },
        { provide: StromDialogyService, useValue: { pridat, detail, skenovat: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(MapaPage);
    fixture.detectChanges();
    page = fixture.componentInstance;
  });

  function pointer(typ: 'down' | 'move' | 'up', x: number, y: number, stromId?: string): void {
    const target = document.createElement('div');
    if (stromId) {
      target.dataset['stromId'] = stromId;
    }
    const e = { pointerId: 1, clientX: x, clientY: y, target } as unknown as PointerEvent;
    if (typ === 'down') page.onPointerDown(e);
    if (typ === 'move') page.onPointerMove(e);
    if (typ === 'up') page.onPointerUp(e);
  }

  it('na mapě ukáže jen stromy s pozicí a nabídne umístění ostatních', () => {
    expect(page.zobrazeneStromy().map((t) => t.strom.id)).toEqual(['idared']);
    expect(page.neumisteneStromy().map((s) => s.id)).toEqual(['bez-mista']);
  });

  it('ťuknutí na prázdné místo otevře formulář s pozicí v metrech', async () => {
    pointer('down', 300, 100);
    pointer('up', 300, 100);
    await Promise.resolve();

    expect(pridat).toHaveBeenCalledWith({ x: 15, y: 5 });
  });

  it('ťuknutí mimo sad nic nepřidá', async () => {
    pointer('down', 5000, 100);
    pointer('up', 5000, 100);
    await Promise.resolve();

    expect(pridat).not.toHaveBeenCalled();
  });

  it('rozměry mapy se berou z aktivního sadu', async () => {
    expect(page.svet()).toEqual({ w: 800, h: 600 });

    aktivniSad.set({ ...SAD, sirka: 60, vyska: 20 });
    expect(page.svet()).toEqual({ w: 1200, h: 400 });

    // 900 px = 45 m - v sadu širokém 60 m už je to uvnitř
    pointer('down', 900, 100);
    pointer('up', 900, 100);
    await Promise.resolve();
    expect(pridat).toHaveBeenCalledWith({ x: 45, y: 5 });
  });

  // tah za úchyt sadu (data-uchop), souřadnice v px = metry × 20
  function tahUchytu(smer: string, z: [number, number], na: [number, number]): void {
    const target = document.createElement('div');
    target.dataset['uchop'] = smer;
    page.onPointerDown({ pointerId: 1, clientX: z[0], clientY: z[1], target } as unknown as PointerEvent);
    page.onPointerMove({ pointerId: 1, clientX: na[0], clientY: na[1], target } as unknown as PointerEvent);
    page.onPointerUp({ pointerId: 1, clientX: na[0], clientY: na[1], target } as unknown as PointerEvent);
  }

  function rezimRozmeru(): void {
    page.zacitZmenuRozmeru();
    // v jsdom nemá plocha rozměr, vrátíme měřítko 1 bez posunu
    page.meritko.set(1);
    page.posun.set({ x: 0, y: 0 });
  }

  it('tažením za roh se změní šířka i výška a uloží se do sadu', async () => {
    rezimRozmeru();
    expect(page.uchyty().map((u) => u.smer)).toEqual(['x', 'y', 'xy']);

    tahUchytu('xy', [800, 600], [1010, 705]);
    expect(page.popisRozmeru()).toBe('50,5 × 35,5 m');

    await page.ulozitRozmery();
    expect(updateSadu).toHaveBeenCalledWith({ ...SAD, sirka: 50.5, vyska: 35.5 });
  });

  it('sad nejde zmenšit tak, aby strom zůstal venku', () => {
    rezimRozmeru();

    tahUchytu('x', [800, 300], [40, 300]);

    // Idared stojí na x = 10 m
    expect(page.rozmery()).toEqual({ sirka: 10, vyska: 30 });
  });

  it('zrušení rozměry vrátí a klepnutí v režimu rozměrů nic nepřidá', async () => {
    rezimRozmeru();
    tahUchytu('y', [400, 600], [400, 200]);
    pointer('down', 300, 100);
    pointer('up', 300, 100);
    await Promise.resolve();

    page.zrusitRezim();

    expect(pridat).not.toHaveBeenCalled();
    expect(page.rozmery()).toEqual(SAD);
    expect(updateSadu).not.toHaveBeenCalled();
  });

  it('ťuknutí na strom otevře detail', async () => {
    pointer('down', 200, 100, 'idared');
    pointer('up', 200, 100, 'idared');
    await Promise.resolve();

    expect(detail).toHaveBeenCalledWith(IDARED);
    expect(pridat).not.toHaveBeenCalled();
  });

  it('dlouhé podržení zapne přesun a puštění uloží novou pozici', async () => {
    vi.useFakeTimers();
    try {
      pointer('down', 200, 100, 'idared');
      vi.advanceTimersByTime(500);
      expect(page.presouvany()?.id).toBe('idared');

      pointer('move', 260, 140);
      pointer('up', 260, 140);
      await Promise.resolve();

      expect(update).toHaveBeenCalledWith({ ...IDARED, pozice: { x: 13, y: 7 } });
      expect(detail).not.toHaveBeenCalled();
      expect(page.presouvany()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('pohyb prstem před podržením posouvá mapu, ne strom', () => {
    vi.useFakeTimers();
    try {
      pointer('down', 200, 100, 'idared');
      pointer('move', 240, 100);
      vi.advanceTimersByTime(500);

      expect(page.presouvany()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('strom bez místa se umístí ťuknutím', async () => {
    page.umistitDalsi();
    pointer('down', 100, 200);
    pointer('up', 100, 200);
    await Promise.resolve();

    expect(update).toHaveBeenCalledWith({ ...BEZ_MISTA, pozice: { x: 5, y: 10 } });
    expect(pridat).not.toHaveBeenCalled();
    expect(page.rezim().typ).toBe('normalni');
  });

  it('tlačítko + zapne a znovu vypne režim přidávání', () => {
    page.prepnoutPridani();
    expect(page.rezim().typ).toBe('pridani');
    page.prepnoutPridani();
    expect(page.rezim().typ).toBe('normalni');
  });

  it('barvu stromu lze přepnout z druhu na stav', () => {
    expect(page.zobrazeneStromy()[0].barva).toBe('#c62828');
    page.barvitPodle.set('stav');
    expect(page.zobrazeneStromy()[0].barva).toBe('#2e7d32');
  });

  it('popisky metrů jsou po 5 m, při oddálení řidčeji', () => {
    // sad 40 × 30 m, okraje (0 a 40) se nepopisují
    expect(page.popiskyMrizky().x.map((p) => p.m)).toEqual([5, 10, 15, 20, 25, 30, 35]);
    expect(page.popiskyMrizky().y.map((p) => p.m)).toEqual([5, 10, 15, 20, 25]);
    expect(page.popiskyMrizky().x[0].left).toBe(100);

    // 4 px na metr - po 5 m by byly jen 20 px od sebe
    page.meritko.set(0.2);
    expect(page.popiskyMrizky().x.map((p) => p.m)).toEqual([10, 20, 30]);
  });

  it('měřítko vybere délku, která se vejde do 100 px', () => {
    expect(page.meritkoMapy()).toEqual({ metru: 5, px: 100 });

    page.meritko.set(0.3);
    expect(page.meritkoMapy()).toEqual({ metru: 10, px: 60 });
  });

  it('strom s otevřeným detailem je zvýrazněný, po zavření už ne', async () => {
    let zavrit!: () => void;
    detail.mockReturnValueOnce(new Promise<void>((resolve) => (zavrit = resolve)));

    const otevreno = page.otevritDetail(IDARED);
    expect(page.zobrazeneStromy()[0].vybrany).toBe(true);

    zavrit();
    await otevreno;
    expect(page.zobrazeneStromy()[0].vybrany).toBe(false);
  });

  it('každé tlačítko na mapě má popis pro čtečku obrazovky', () => {
    const fixture = TestBed.createComponent(MapaPage);
    fixture.detectChanges();
    const tlacitka = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button, ion-button, ion-fab-button')];

    expect(tlacitka.length).toBeGreaterThan(5);
    for (const t of tlacitka) {
      const popis = t.getAttribute('aria-label') ?? t.textContent?.trim();
      expect(popis, t.outerHTML.slice(0, 80)).toBeTruthy();
    }
  });

  it('bez sadu schová mapu, GPS i tlačítko + a nabídne založení sadu', () => {
    bezSadu.set(true);
    const fixture = TestBed.createComponent(MapaPage);
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('app-bez-sadu')).not.toBeNull();
    expect(html.querySelector<HTMLElement>('.mapa')?.hidden).toBe(true);
    expect(html.querySelector('ion-fab')).toBeNull();
    expect(html.querySelector('[aria-label*="GPS"]')).toBeNull();
  });

  it('legendu jde sbalit a znovu rozbalit', () => {
    expect(page.legendaOtevrena()).toBe(true);
    page.prepnoutLegendu();
    expect(page.legendaOtevrena()).toBe(false);
    page.prepnoutLegendu();
    expect(page.legendaOtevrena()).toBe(true);
  });
});
