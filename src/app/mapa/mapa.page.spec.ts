import { signal } from '@angular/core';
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
  const update = vi.fn().mockResolvedValue(undefined);
  const pridat = vi.fn().mockResolvedValue(null);
  const detail = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    stromy = signal([IDARED, BEZ_MISTA]);
    aktivniSad = signal<Sad | null>(SAD);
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

    // 900 px = 45 m – v sadu širokém 60 m už je to uvnitř
    pointer('down', 900, 100);
    pointer('up', 900, 100);
    await Promise.resolve();
    expect(pridat).toHaveBeenCalledWith({ x: 45, y: 5 });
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
});
