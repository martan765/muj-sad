import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ScheduleOptions } from '@capacitor/local-notifications';
import { AlertController, provideIonicAngular } from '@ionic/angular';
import { vi } from 'vitest';

import type { Sad } from '../models/sad';
import type { Ukol } from '../models/ukol';

import type { NotifikaceApi } from './notifikace.service';
import { NOTIFIKACE_API, NotifikaceService } from './notifikace.service';
import { SadService } from './sad.service';
import { StromService } from './strom.service';
import { UkolService } from './ukol.service';
import { ZaznamService } from './zaznam.service';

const ulozene = new Map<string, string>();
vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: ({ key }: { key: string }) => Promise.resolve({ value: ulozene.get(key) ?? null }),
    set: ({ key, value }: { key: string; value: string }) => {
      ulozene.set(key, value);
      return Promise.resolve();
    },
  },
}));
vi.mock('@capacitor/app', () => ({ App: { addListener: () => Promise.resolve({ remove: () => Promise.resolve() }) } }));

const SAD: Sad = { id: 'sad', nazev: 'Za domem', sirka: 40, vyska: 30, createdAt: '' };
const UKOL: Ukol = {
  id: 'u',
  sadId: 'sad',
  typ: 'Řez',
  nazev: 'Řez jabloní',
  termin: '2026-07-07',
  hotovo: false,
  createdAt: '',
};

describe('NotifikaceService', () => {
  let povoleni: 'granted' | 'denied';
  let pending: { id: number }[];
  let plugin: Record<keyof NotifikaceApi['plugin'], ReturnType<typeof vi.fn>>;
  let ukoly: ReturnType<typeof signal<Ukol[]>>;
  let alertRole: string;

  function vytvorit(nativni = true): NotifikaceService {
    TestBed.configureTestingModule({
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: NOTIFIKACE_API, useValue: { plugin, nativni } },
        { provide: UkolService, useValue: { ukoly, initialize: () => Promise.resolve() } },
        { provide: ZaznamService, useValue: { zaznamy: signal([]), initialize: () => Promise.resolve() } },
        { provide: SadService, useValue: { sady: signal([SAD]) } },
        { provide: StromService, useValue: { stromy: signal([]), initialize: () => Promise.resolve() } },
        {
          provide: AlertController,
          useValue: {
            create: () =>
              Promise.resolve({
                present: () => Promise.resolve(),
                onDidDismiss: () => Promise.resolve({ role: alertRole }),
              }),
          },
        },
      ],
    });
    return TestBed.inject(NotifikaceService);
  }

  // efekt → 1,5 s čekání → plánování
  async function doplanovat(service: NotifikaceService): Promise<void> {
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(2000);
    await service.hotovo();
  }

  function naplanovane(): ScheduleOptions['notifications'] {
    const volani = plugin.schedule.mock.calls.at(-1) as [ScheduleOptions] | undefined;
    return volani?.[0].notifications ?? [];
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 6, 6, 6, 0));
    ulozene.clear();
    povoleni = 'granted';
    pending = [];
    alertRole = 'confirm';
    ukoly = signal([UKOL]);
    plugin = {
      schedule: vi.fn(() => Promise.resolve({ notifications: [] })),
      getPending: vi.fn(() => Promise.resolve({ notifications: pending })),
      cancel: vi.fn(() => Promise.resolve()),
      checkPermissions: vi.fn(() => Promise.resolve({ display: povoleni })),
      requestPermissions: vi.fn(() => Promise.resolve({ display: povoleni })),
      createChannel: vi.fn(() => Promise.resolve()),
      addListener: vi.fn(() => Promise.resolve({ remove: () => Promise.resolve() })),
    };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('vypnuté nic neplánují a o oprávnění se neptají', async () => {
    const service = vytvorit();
    await service.initialize();
    await doplanovat(service);

    expect(plugin.schedule).not.toHaveBeenCalled();
    expect(plugin.requestPermissions).not.toHaveBeenCalled();
  });

  it('zapnutí se zeptá na oprávnění a naplánuje souhrn s cestou na úkoly', async () => {
    const service = vytvorit();
    await service.initialize();

    expect(await service.zapnout()).toBe(true);
    await doplanovat(service);

    expect(plugin.requestPermissions).toHaveBeenCalled();
    const [souhrn] = naplanovane();
    expect(souhrn).toMatchObject({
      title: 'Dnes v sadu: 1 úkol',
      body: 'Řez jabloní',
      channelId: 'sad',
      smallIcon: 'ic_stat_sad',
      isExactNotification: false,
      extra: { cesta: '/tabs/ukoly' },
    });
    expect(souhrn.schedule?.at).toEqual(new Date(2026, 6, 7, 7, 0));
    expect(JSON.parse(ulozene.get('notifikace') ?? '{}')).toMatchObject({ zapnuto: true, cas: '07:00' });
  });

  it('bez povolení zůstanou vypnuté', async () => {
    povoleni = 'denied';
    const service = vytvorit();
    await service.initialize();

    expect(await service.zapnout()).toBe(false);
    expect(service.nastaveni().zapnuto).toBe(false);
    expect(service.povoleno()).toBe(false);
  });

  it('po změně úkolů plán přepočítá a staré naše notifikace zruší, cizí nechá', async () => {
    ulozene.set('notifikace', JSON.stringify({ zapnuto: true, cas: '06:30', lhuty: true }));
    const service = vytvorit();
    await service.initialize();
    await doplanovat(service);
    pending = [{ id: 202607071 }, { id: 42 }];

    ukoly.set([{ ...UKOL, hotovo: true }]);
    await doplanovat(service);

    expect(plugin.cancel).toHaveBeenLastCalledWith({ notifications: [{ id: 202607071 }] });
    expect(plugin.schedule).toHaveBeenCalledTimes(1);
    expect(service.nastaveni().cas).toBe('06:30');
  });

  it('vypnutí naplánované zruší', async () => {
    ulozene.set('notifikace', JSON.stringify({ zapnuto: true, cas: '07:00', lhuty: true }));
    const service = vytvorit();
    await service.initialize();
    await doplanovat(service);
    pending = [{ id: 202607071 }];

    await service.vypnout();
    await doplanovat(service);

    expect(plugin.cancel).toHaveBeenCalledWith({ notifications: [{ id: 202607071 }] });
    expect(plugin.schedule).toHaveBeenCalledTimes(1);
  });

  it('nabídka po prvním úkolu přijde jen jednou', async () => {
    alertRole = 'cancel';
    const service = vytvorit();
    await service.initialize();
    const create = vi.spyOn(TestBed.inject(AlertController), 'create');

    await service.nabidnout();
    await service.nabidnout();

    expect(create).toHaveBeenCalledTimes(1);
    expect(service.nastaveni().zapnuto).toBe(false);
  });

  it('v prohlížeči nic nedělá', async () => {
    const service = vytvorit(false);
    await service.initialize();

    expect(await service.zapnout()).toBe(false);
    await service.nabidnout();
    await doplanovat(service);

    expect(plugin.createChannel).not.toHaveBeenCalled();
    expect(plugin.schedule).not.toHaveBeenCalled();
  });
});
