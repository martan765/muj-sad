import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import type { Sad } from '../models/sad';

import { SadService } from './sad.service';
import { StromService } from './strom.service';

// Preferences nahradíme obyčejnou mapou v paměti
const uloziste = vi.hoisted(() => new Map<string, string>());

vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: vi.fn(({ key }: { key: string }) => Promise.resolve({ value: uloziste.get(key) ?? null })),
    set: vi.fn(({ key, value }: { key: string; value: string }) => {
      uloziste.set(key, value);
      return Promise.resolve();
    }),
  },
}));

const ZA_DOMEM: Sad = {
  id: 'za-domem',
  nazev: 'Za domem',
  sirka: 25,
  vyska: 12,
  createdAt: '2026-11-20T10:00:00.000Z',
};
const U_CHATY: Sad = { id: 'u-chaty', nazev: 'U chaty', sirka: 60, vyska: 40, createdAt: '2026-11-21T10:00:00.000Z' };

describe('SadService', () => {
  beforeEach(() => {
    uloziste.clear();
    TestBed.resetTestingModule();
  });

  function ulozeno<T>(key: string): T {
    return JSON.parse(uloziste.get(key) ?? 'null') as T;
  }

  // nová instance služby, jako by se aplikace spustila znovu
  function restart(): SadService {
    TestBed.resetTestingModule();
    return TestBed.inject(SadService);
  }

  it('při prvním spuštění založí Můj sad 40 × 30 m', async () => {
    const service = TestBed.inject(SadService);

    await service.initialize();

    expect(service.sady()).toHaveLength(1);
    expect(service.aktivniSad()).toMatchObject({ nazev: 'Můj sad', sirka: 40, vyska: 30 });
    expect(ulozeno<Sad[]>('sady')).toHaveLength(1);
  });

  it('přidá sad a uloží ho', async () => {
    const service = TestBed.inject(SadService);

    await service.add(ZA_DOMEM);

    expect(service.sady().map((s) => s.nazev)).toEqual(['Můj sad', 'Za domem']);
    expect(ulozeno<Sad[]>('sady')[1]).toEqual(ZA_DOMEM);
  });

  it('převede staré stromy bez sadId do Můj sad', async () => {
    uloziste.set(
      'stromy',
      JSON.stringify([
        { id: 's1', druh: 'Jabloň', odruda: 'Idared', datumVysadby: '2020-04-01', createdAt: '2026-11-01' },
        { id: 's2', druh: 'Hrušeň', odruda: 'Konference', datumVysadby: '2021-04-01', createdAt: '2026-11-02' },
      ]),
    );
    const stromy = TestBed.inject(StromService);
    const sady = TestBed.inject(SadService);

    await stromy.initialize();

    const mujSad = sady.aktivniSad()!;
    expect(mujSad.nazev).toBe('Můj sad');
    expect(stromy.stromy().every((s) => s.sadId === mujSad.id)).toBe(true);
    expect(stromy.stromyAktivnihoSadu()).toHaveLength(2);
    expect(ulozeno<{ sadId: string }[]>('stromy').map((s) => s.sadId)).toEqual([mujSad.id, mujSad.id]);
  });

  it('stromy, které už sad mají, nechá být', async () => {
    uloziste.set('sady', JSON.stringify([ZA_DOMEM, U_CHATY]));
    uloziste.set(
      'stromy',
      JSON.stringify([{ id: 's1', sadId: 'u-chaty', druh: 'Jabloň', odruda: 'Idared', datumVysadby: '2020-04-01' }]),
    );
    const stromy = TestBed.inject(StromService);

    await stromy.initialize();

    expect(stromy.stromy()[0].sadId).toBe('u-chaty');
    expect(TestBed.inject(SadService).sady()).toHaveLength(2);
  });

  it('poslední sad smazat nejde', async () => {
    const service = TestBed.inject(SadService);
    await service.initialize();

    const smazano = await service.remove(service.aktivniSadId()!);

    expect(smazano).toBe(false);
    expect(service.sady()).toHaveLength(1);
  });

  it('smazání aktivního sadu přepne na jiný', async () => {
    uloziste.set('sady', JSON.stringify([ZA_DOMEM, U_CHATY]));
    uloziste.set('aktivniSad', 'u-chaty');
    const service = TestBed.inject(SadService);

    expect(await service.remove('u-chaty')).toBe(true);

    expect(service.sady()).toEqual([ZA_DOMEM]);
    expect(service.aktivniSadId()).toBe('za-domem');
    expect(uloziste.get('aktivniSad')).toBe('za-domem');
  });

  it('přepne aktivní sad a pamatuje si ho i po restartu', async () => {
    uloziste.set('sady', JSON.stringify([ZA_DOMEM, U_CHATY]));
    const service = TestBed.inject(SadService);
    await service.initialize();
    expect(service.aktivniSadId()).toBe('za-domem');

    await service.nastavitAktivni('u-chaty');
    expect(service.aktivniSad()).toEqual(U_CHATY);

    const poRestartu = restart();
    await poRestartu.initialize();
    expect(poRestartu.aktivniSadId()).toBe('u-chaty');
  });

  it('propojený sad bere polohu z druhého sadu a po jeho smazání si ji nechá', async () => {
    const poloha = { lat: 49.22654, lng: 17.66701 };
    uloziste.set(
      'sady',
      JSON.stringify([
        { ...ZA_DOMEM, poloha },
        { ...U_CHATY, polohaZeSadu: 'za-domem' },
      ]),
    );
    uloziste.set('aktivniSad', 'u-chaty');
    const service = TestBed.inject(SadService);
    await service.initialize();

    expect(service.polohaAktivnihoSadu()).toEqual(poloha);

    await service.remove('za-domem');
    expect(service.aktivniSad()).toEqual({ ...U_CHATY, poloha });
  });

  it('neexistující sad aktivní nenastaví', async () => {
    uloziste.set('sady', JSON.stringify([ZA_DOMEM]));
    const service = TestBed.inject(SadService);

    await service.nastavitAktivni('neexistuje');

    expect(service.aktivniSadId()).toBe('za-domem');
    expect(uloziste.has('aktivniSad')).toBe(false);
  });

  it('nový strom dostane aktivní sad a seznam ukazuje jen stromy aktivního sadu', async () => {
    uloziste.set('sady', JSON.stringify([ZA_DOMEM, U_CHATY]));
    const sady = TestBed.inject(SadService);
    const stromy = TestBed.inject(StromService);
    const novy = {
      id: 'n1',
      sadId: '',
      druh: 'Švestka',
      odruda: 'Čačanská',
      datumVysadby: '2025-03-01',
      createdAt: '',
    } as const;

    await stromy.add({ ...novy });
    expect(stromy.stromy()[0].sadId).toBe('za-domem');

    await sady.nastavitAktivni('u-chaty');
    expect(stromy.stromyAktivnihoSadu()).toEqual([]);

    await stromy.removeVSadu('za-domem');
    expect(stromy.stromy()).toEqual([]);
  });
});
