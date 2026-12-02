import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import type { Sad } from '../models/sad';
import type { Strom } from '../models/strom';

import { CloudDataService } from './cloud-data.service';
import { FakeCloudData } from './cloud-data.service.fake';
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
    remove: vi.fn(({ key }: { key: string }) => {
      uloziste.delete(key);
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
  const cloud = new FakeCloudData();

  // nová instance služeb, jako by se aplikace spustila znovu
  function restart(): void {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: CloudDataService, useValue: cloud }] });
  }

  beforeEach(() => {
    uloziste.clear();
    cloud.vymazat();
    restart();
  });

  it('při prvním spuštění založí Můj sad 40 × 30 m a uloží ho do cloudu', async () => {
    const service = TestBed.inject(SadService);

    await service.initialize();

    expect(service.sady()).toHaveLength(1);
    expect(service.aktivniSad()).toMatchObject({ nazev: 'Můj sad', sirka: 40, vyska: 30 });
    expect(cloud.obsah<Sad>('sady')).toEqual(service.sady());
  });

  it('přidá sad a uloží ho', async () => {
    const service = TestBed.inject(SadService);
    await service.initialize();
    // nový sad je vždycky mladší než Můj sad, proto skutečné datum
    const novy = { ...ZA_DOMEM, createdAt: new Date(Date.now() + 1000).toISOString() };

    await service.add(novy);

    expect(service.sady().map((s) => s.nazev)).toEqual(['Můj sad', 'Za domem']);
    expect(cloud.obsah<Sad>('sady')).toContainEqual(novy);
  });

  it('sady z cloudu načte seřazené od nejstaršího', async () => {
    await cloud.ulozit('sady', [U_CHATY, ZA_DOMEM]);
    const service = TestBed.inject(SadService);

    await service.initialize();

    expect(service.sady()).toEqual([ZA_DOMEM, U_CHATY]);
  });

  it('sady z Preferences přesune do cloudu a z Preferences je smaže', async () => {
    uloziste.set('sady', JSON.stringify([ZA_DOMEM, U_CHATY]));
    const service = TestBed.inject(SadService);

    await service.initialize();

    expect(service.sady()).toEqual([ZA_DOMEM, U_CHATY]);
    expect(cloud.obsah<Sad>('sady')).toHaveLength(2);
    expect(uloziste.has('sady')).toBe(false);
  });

  it('když cloud nejde načíst, appka nespadne a nic do cloudu nezapíše', async () => {
    cloud.selhat = true;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const service = TestBed.inject(SadService);

    await service.initialize();

    expect(service.initialized()).toBe(true);
    expect(service.sady()).toHaveLength(1);
    expect(cloud.obsah('sady')).toEqual([]);
  });

  it('převede staré stromy z Preferences do cloudu a dá je do Můj sad', async () => {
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
    expect(stromy.stromyAktivnihoSadu()).toHaveLength(2);
    expect(cloud.obsah<Strom>('stromy').map((s) => s.sadId)).toEqual([mujSad.id, mujSad.id]);
    expect(uloziste.has('stromy')).toBe(false);
  });

  it('stromy, které už sad mají, nechá být', async () => {
    await cloud.ulozit('sady', [ZA_DOMEM, U_CHATY]);
    await cloud.ulozit('stromy', [
      { id: 's1', sadId: 'u-chaty', druh: 'Jabloň', odruda: 'Idared', datumVysadby: '2020-04-01' },
    ]);
    const stromy = TestBed.inject(StromService);

    await stromy.initialize();

    expect(stromy.stromy()[0].sadId).toBe('u-chaty');
    expect(TestBed.inject(SadService).sady()).toHaveLength(2);
  });

  it('smaže i poslední sad a nezůstane žádný aktivní', async () => {
    const service = TestBed.inject(SadService);
    await service.initialize();

    const smazano = await service.remove(service.aktivniSadId()!);

    expect(smazano).toBe(true);
    expect(service.sady()).toEqual([]);
    expect(service.aktivniSad()).toBeNull();
    expect(service.bezSadu()).toBe(true);
    expect(uloziste.has('aktivniSad')).toBe(false);
  });

  it('po smazání všech sadů a restartu nezaloží znovu Můj sad', async () => {
    const prvni = TestBed.inject(SadService);
    await prvni.initialize();
    await prvni.remove(prvni.aktivniSadId()!);

    restart();
    const service = TestBed.inject(SadService);
    await service.initialize();

    expect(service.sady()).toEqual([]);
    expect(service.bezSadu()).toBe(true);
    expect(cloud.obsah('sady')).toEqual([]);
  });

  it('během načítání neplatí ani „bez sadu“, ani „má sad“', async () => {
    await cloud.ulozit('sady', [ZA_DOMEM]);
    const service = TestBed.inject(SadService);

    const nacitani = service.initialize();
    expect(service.bezSadu()).toBe(false);
    expect(service.maSad()).toBe(false);

    await nacitani;
    expect(service.maSad()).toBe(true);
  });

  it('stávající uživatel se sady si zapamatuje, že sad už měl', async () => {
    // sady z doby před touto verzí – značka v Preferences ještě není
    await cloud.ulozit('sady', [ZA_DOMEM]);
    const service = TestBed.inject(SadService);
    await service.initialize();

    expect(uloziste.get('sadZalozen')).toBe('1');
  });

  it('bez sadu nový sad přidá a hned ho nastaví', async () => {
    const prvni = TestBed.inject(SadService);
    await prvni.initialize();
    await prvni.remove(prvni.aktivniSadId()!);

    await prvni.add(U_CHATY);
    await prvni.nastavitAktivni(U_CHATY.id);

    expect(prvni.bezSadu()).toBe(false);
    expect(prvni.aktivniSad()).toEqual(U_CHATY);
  });

  it('smazání aktivního sadu přepne na jiný', async () => {
    await cloud.ulozit('sady', [ZA_DOMEM, U_CHATY]);
    uloziste.set('aktivniSad', 'u-chaty');
    const service = TestBed.inject(SadService);

    expect(await service.remove('u-chaty')).toBe(true);

    expect(service.sady()).toEqual([ZA_DOMEM]);
    expect(cloud.obsah('sady')).toEqual([ZA_DOMEM]);
    expect(service.aktivniSadId()).toBe('za-domem');
    expect(uloziste.get('aktivniSad')).toBe('za-domem');
  });

  it('přepne aktivní sad a pamatuje si ho i po restartu', async () => {
    await cloud.ulozit('sady', [ZA_DOMEM, U_CHATY]);
    const service = TestBed.inject(SadService);
    await service.initialize();
    expect(service.aktivniSadId()).toBe('za-domem');

    await service.nastavitAktivni('u-chaty');
    expect(service.aktivniSad()).toEqual(U_CHATY);

    restart();
    const poRestartu = TestBed.inject(SadService);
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
    expect(cloud.obsah('sady')).toEqual([{ ...U_CHATY, poloha }]);
  });

  it('neexistující sad aktivní nenastaví', async () => {
    await cloud.ulozit('sady', [ZA_DOMEM]);
    const service = TestBed.inject(SadService);

    await service.nastavitAktivni('neexistuje');

    expect(service.aktivniSadId()).toBe('za-domem');
    expect(uloziste.has('aktivniSad')).toBe(false);
  });

  it('nový strom dostane aktivní sad a seznam ukazuje jen stromy aktivního sadu', async () => {
    await cloud.ulozit('sady', [ZA_DOMEM, U_CHATY]);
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
    expect(cloud.obsah<Strom>('stromy')[0].sadId).toBe('za-domem');

    await sady.nastavitAktivni('u-chaty');
    expect(stromy.stromyAktivnihoSadu()).toEqual([]);

    await stromy.removeVSadu('za-domem');
    expect(stromy.stromy()).toEqual([]);
    expect(cloud.obsah('stromy')).toEqual([]);
  });

  it('po přepnutí účtu načte sady znovu z cloudu', async () => {
    await cloud.ulozit('sady', [ZA_DOMEM]);
    const service = TestBed.inject(SadService);
    await service.initialize();

    // jiný účet = jiný obsah cloudu
    cloud.vymazat();
    await cloud.ulozit('sady', [U_CHATY]);
    await service.znovuNacist();

    expect(service.sady()).toEqual([U_CHATY]);
    expect(service.aktivniSadId()).toBe('u-chaty');
  });

  it('strom přidaný na jiném zařízení se objeví bez obnovení stránky', async () => {
    await cloud.ulozit('sady', [ZA_DOMEM]);
    const stromy = TestBed.inject(StromService);
    await stromy.initialize();
    expect(stromy.stromy()).toEqual([]);

    // zápis rovnou do „cloudu“, jako by ho udělalo jiné zařízení
    await cloud.ulozit('stromy', [
      {
        id: 'z-jinde',
        sadId: 'za-domem',
        druh: 'Jabloň',
        odruda: 'Rubín',
        datumVysadby: '2024-04-01',
        createdAt: '2026-12-01',
      },
    ]);

    expect(stromy.stromyAktivnihoSadu().map((s) => s.id)).toEqual(['z-jinde']);
  });

  it('sad smazaný na jiném zařízení zmizí a aktivní se přepne na zbylý', async () => {
    await cloud.ulozit('sady', [ZA_DOMEM, U_CHATY]);
    uloziste.set('aktivniSad', 'u-chaty');
    const service = TestBed.inject(SadService);
    await service.initialize();

    await cloud.smazat('sady', ['u-chaty']);

    expect(service.sady()).toEqual([ZA_DOMEM]);
    expect(service.aktivniSadId()).toBe('za-domem');
  });

  it('po přepnutí účtu poslouchá jen jednou, starý posluchač skončí', async () => {
    const service = TestBed.inject(SadService);
    await service.initialize();

    await service.znovuNacist();

    expect(cloud.pocetPosluchacu('sady')).toBe(1);
  });
});
