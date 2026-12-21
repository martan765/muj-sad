import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import type { Sad } from '../models/sad';
import type { Ukol } from '../models/ukol';
import { formatDate, pridatDny } from '../utils/datum';

import { CloudDataService } from './cloud-data.service';
import { FakeCloudData } from './cloud-data.service.fake';
import { SadService } from './sad.service';
import { UkolService } from './ukol.service';

// Preferences nahradíme obyčejnou mapou v paměti
const uloziste = vi.hoisted(() => new Map<string, string>());

vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: vi.fn(({ key }: { key: string }) => Promise.resolve({ value: uloziste.get(key) ?? null })),
    set: vi.fn(({ key, value }: { key: string; value: string }) => {
      uloziste.set(key, value);
      return Promise.resolve();
    }),
    remove: vi.fn(({ key }: { key: string }) => {
      uloziste.delete(key);
      return Promise.resolve();
    }),
  },
}));

const ZA_DOMEM: Sad = { id: 'za-domem', nazev: 'Za domem', sirka: 25, vyska: 12, createdAt: '2026-11-20' };
const U_CHATY: Sad = { id: 'u-chaty', nazev: 'U chaty', sirka: 60, vyska: 40, createdAt: '2026-11-21' };
const dnes = formatDate(new Date());

function ukol(id: string, data: Partial<Ukol> = {}): Ukol {
  return {
    id,
    sadId: 'za-domem',
    typ: 'Řez',
    nazev: `Úkol ${id}`,
    termin: dnes,
    hotovo: false,
    createdAt: '2026-11-01',
    ...data,
  };
}

describe('UkolService', () => {
  const cloud = new FakeCloudData();
  let service: UkolService;

  function spustit(): UkolService {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: CloudDataService, useValue: cloud }] });
    return TestBed.inject(UkolService);
  }

  beforeEach(async () => {
    uloziste.clear();
    cloud.vymazat();
    await cloud.ulozit('sady', [ZA_DOMEM, U_CHATY]);
    service = spustit();
  });

  function ulozene(): Ukol[] {
    return cloud.obsah<Ukol>('ukoly');
  }

  it('přidá úkol do aktivního sadu a uloží ho', async () => {
    await service.add(ukol('a', { sadId: '' }));

    expect(service.ukoly()[0].sadId).toBe('za-domem');
    expect(ulozene().map((u) => u.id)).toEqual(['a']);
  });

  it('ukazuje jen úkoly aktivního sadu', async () => {
    await service.add(ukol('a'));
    await service.add(ukol('b', { sadId: 'u-chaty' }));

    expect(service.ukolyAktivnihoSadu().map((u) => u.id)).toEqual(['a']);

    await TestBed.inject(SadService).nastavitAktivni('u-chaty');
    expect(service.ukolyAktivnihoSadu().map((u) => u.id)).toEqual(['b']);
  });

  it('odškrtnutí zapíše dnešní datum a druhé ho zase zruší', async () => {
    await service.add(ukol('a'));

    await service.prepnoutHotovo('a');
    expect(service.ukoly()[0]).toMatchObject({ hotovo: true, hotovoDne: dnes });
    expect(ulozene()[0]).toMatchObject({ hotovo: true, hotovoDne: dnes });

    await service.prepnoutHotovo('a');
    expect(service.ukoly()[0].hotovo).toBe(false);
    expect(service.ukoly()[0]).not.toHaveProperty('hotovoDne');
    expect(ulozene()[0]).not.toHaveProperty('hotovoDne');
  });

  it('odškrtnutí opakovaného úkolu naplánuje další termín', async () => {
    await service.add(ukol('postrik', { typ: 'Postřik', termin: dnes, opakovani: { kazdych: 14, jednotka: 'den' } }));

    const vysledek = await service.prepnoutHotovo('postrik');

    const dalsi = vysledek?.dalsi;
    expect(dalsi).toMatchObject({ typ: 'Postřik', termin: pridatDny(dnes, 14), hotovo: false });
    expect(dalsi).not.toHaveProperty('hotovoDne');
    expect(dalsi?.opakovani).toEqual({ kazdych: 14, jednotka: 'den' });
    expect(vysledek?.ukol).toMatchObject({ hotovo: true, navazujiciId: dalsi?.id });
    expect(ulozene()).toHaveLength(2);
    expect(service.ukoly().find((u) => u.id === dalsi?.id)).toBeDefined();
  });

  it('vrácení odškrtnutí smaže naplánovaný další termín', async () => {
    await service.add(ukol('rez', { opakovani: { kazdych: 1, jednotka: 'rok' } }));
    const dalsiId = (await service.prepnoutHotovo('rez'))?.dalsi?.id;

    await service.prepnoutHotovo('rez');

    expect(service.ukoly().map((u) => u.id)).toEqual(['rez']);
    expect(ulozene().map((u) => u.id)).toEqual(['rez']);
    expect(service.ukoly()[0]).not.toHaveProperty('navazujiciId');
    expect(dalsiId).toBeDefined();
  });

  it('hotový navazující úkol se při vrácení nesmaže', async () => {
    await service.add(ukol('rez', { opakovani: { kazdych: 7, jednotka: 'den' } }));
    const dalsiId = (await service.prepnoutHotovo('rez'))!.dalsi!.id;
    await service.prepnoutHotovo(dalsiId);

    await service.prepnoutHotovo('rez');

    expect(service.ukoly().some((u) => u.id === dalsiId)).toBe(true);
  });

  it('se stromem se smažou jen jeho úkoly a jdou vrátit', async () => {
    await service.add(ukol('sad'));
    await service.add(ukol('s1', { stromId: 'strom-1' }));
    await service.add(ukol('s2', { stromId: 'strom-2' }));

    const smazane = await service.removeStromu('strom-1');

    expect(smazane.map((u) => u.id)).toEqual(['s1']);
    expect(
      ulozene()
        .map((u) => u.id)
        .sort(),
    ).toEqual(['s2', 'sad']);

    await service.obnovit(smazane);
    expect(
      service
        .ukoly()
        .map((u) => u.id)
        .sort(),
    ).toEqual(['s1', 's2', 'sad']);
    expect(ulozene()).toHaveLength(3);
  });

  it('se sadem se smažou všechny jeho úkoly', async () => {
    await service.add(ukol('a'));
    await service.add(ukol('b', { sadId: 'u-chaty' }));

    await service.removeSadu('za-domem');

    expect(service.ukoly().map((u) => u.id)).toEqual(['b']);
    expect(ulozene().map((u) => u.id)).toEqual(['b']);
  });

  it('spočítá nehotové úkoly po termínu', async () => {
    await service.add(ukol('stary', { termin: pridatDny(dnes, -3) }));
    await service.add(ukol('hotovy', { termin: pridatDny(dnes, -3), hotovo: true }));
    await service.add(ukol('dnesni'));

    expect(service.pocetPoTerminu()).toBe(1);
  });

  it('po restartu načte úkoly z cloudu od nejnovějšího', async () => {
    await cloud.ulozit('ukoly', [
      ukol('stary', { createdAt: '2026-10-01' }),
      ukol('novy', { createdAt: '2026-11-30' }),
    ]);

    const poRestartu = spustit();
    await poRestartu.initialize();

    expect(poRestartu.ukoly().map((u) => u.id)).toEqual(['novy', 'stary']);
  });

  it('úkoly z Preferences přesune do cloudu', async () => {
    uloziste.set('ukoly', JSON.stringify([ukol('a'), ukol('b')]));

    const novy = spustit();
    await novy.initialize();

    expect(novy.ukoly()).toHaveLength(2);
    expect(ulozene()).toHaveLength(2);
    expect(uloziste.has('ukoly')).toBe(false);
  });

  it('poškozená stará data nespadnou, jen začne prázdný seznam', async () => {
    uloziste.set('ukoly', '{nesmysl');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const novy = spustit();
    await novy.initialize();

    expect(novy.ukoly()).toEqual([]);
    expect(novy.initialized()).toBe(true);
  });
});
