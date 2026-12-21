import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import type { Sad } from '../models/sad';
import type { Zaznam } from '../models/zaznam';

import { CloudDataService } from './cloud-data.service';
import { FakeCloudData } from './cloud-data.service.fake';
import { ZaznamService } from './zaznam.service';

vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: vi.fn(() => Promise.resolve({ value: null })),
    set: vi.fn(() => Promise.resolve()),
    remove: vi.fn(() => Promise.resolve()),
  },
}));

const ZA_DOMEM: Sad = { id: 'za-domem', nazev: 'Za domem', sirka: 25, vyska: 12, createdAt: '2026-11-20' };
const U_CHATY: Sad = { id: 'u-chaty', nazev: 'U chaty', sirka: 60, vyska: 40, createdAt: '2026-11-21' };

function zaznam(id: string, data: Partial<Zaznam> = {}): Zaznam {
  return {
    id,
    sadId: 'za-domem',
    typ: 'Sklizeň',
    datum: '2026-09-01',
    createdAt: `2026-09-01T00:00:0${id.length}`,
    ...data,
  };
}

describe('ZaznamService', () => {
  const cloud = new FakeCloudData();
  let service: ZaznamService;

  function spustit(): ZaznamService {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: CloudDataService, useValue: cloud }] });
    return TestBed.inject(ZaznamService);
  }

  function ulozene(): string[] {
    return cloud
      .obsah<Zaznam>('zaznamy')
      .map((z) => z.id)
      .sort();
  }

  beforeEach(async () => {
    cloud.vymazat();
    await cloud.ulozit('sady', [ZA_DOMEM, U_CHATY]);
    service = spustit();
  });

  it('přidá záznam do aktivního sadu a uloží ho', async () => {
    const novy = await service.add(zaznam('a', { sadId: '' }));

    expect(novy.sadId).toBe('za-domem');
    expect(ulozene()).toEqual(['a']);
  });

  it('ukazuje jen záznamy aktivního sadu, nejnovější podle data nahoře', async () => {
    await service.add(zaznam('stary', { datum: '2026-06-01' }));
    await service.add(zaznam('novy', { datum: '2026-09-15' }));
    await service.add(zaznam('chata', { sadId: 'u-chaty' }));

    expect(service.zaznamyAktivnihoSadu().map((z) => z.id)).toEqual(['novy', 'stary']);
  });

  it('upraví a smaže záznam', async () => {
    await service.add(zaznam('a'));

    await service.update({ ...zaznam('a'), mnozstvi: 12 });
    expect(cloud.obsah<Zaznam>('zaznamy')[0].mnozstvi).toBe(12);

    await service.remove('a');
    expect(service.zaznamy()).toEqual([]);
    expect(ulozene()).toEqual([]);
  });

  it('smaže záznam vzniklý z úkolu', async () => {
    await service.add(zaznam('z-ukolu', { ukolId: 'u1' }));
    await service.add(zaznam('rucni'));

    await service.removeUkolu('u1');

    expect(ulozene()).toEqual(['rucni']);
  });

  it('se stromem se smažou jeho záznamy a jdou vrátit', async () => {
    await service.add(zaznam('sad'));
    await service.add(zaznam('s1', { stromId: 'strom-1' }));
    await service.add(zaznam('s2', { stromId: 'strom-2' }));

    const smazane = await service.removeStromu('strom-1');
    expect(smazane.map((z) => z.id)).toEqual(['s1']);
    expect(ulozene()).toEqual(['s2', 'sad']);

    await service.obnovit(smazane);
    expect(ulozene()).toEqual(['s1', 's2', 'sad']);
  });

  it('se sadem se smažou všechny jeho záznamy', async () => {
    await service.add(zaznam('a'));
    await service.add(zaznam('b', { sadId: 'u-chaty' }));

    await service.removeSadu('za-domem');

    expect(ulozene()).toEqual(['b']);
  });

  it('záznam z jiného zařízení se objeví sám', async () => {
    await service.initialize();

    await cloud.ulozit('zaznamy', [zaznam('odjinud')]);

    expect(service.zaznamy().map((z) => z.id)).toEqual(['odjinud']);
  });

  it('po restartu načte záznamy z cloudu', async () => {
    await cloud.ulozit('zaznamy', [zaznam('a'), zaznam('b')]);

    const poRestartu = spustit();
    await poRestartu.initialize();

    expect(poRestartu.zaznamy()).toHaveLength(2);
  });

  it('nedostupný cloud nespadne, jen začne prázdný deník', async () => {
    cloud.selhat = true;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const novy = spustit();
    await novy.initialize();

    expect(novy.zaznamy()).toEqual([]);
    expect(novy.initialized()).toBe(true);
  });
});
