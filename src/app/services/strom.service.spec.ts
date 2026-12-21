import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import type { Sad } from '../models/sad';
import type { Strom } from '../models/strom';

import { CloudDataService } from './cloud-data.service';
import { FakeCloudData } from './cloud-data.service.fake';
import { StromService } from './strom.service';

vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: vi.fn(() => Promise.resolve({ value: null })),
    set: vi.fn(() => Promise.resolve()),
    remove: vi.fn(() => Promise.resolve()),
  },
}));

const SAD: Sad = { id: 'sad', nazev: 'Za domem', sirka: 40, vyska: 30, createdAt: '2026-01-01' };

function strom(id: string, data: Partial<Strom> = {}): Strom {
  return { id, sadId: 'sad', druh: 'Švestka', odruda: 'Durancie', datumVysadby: '2020-04-01', createdAt: id, ...data };
}

describe('StromService - čísla stromů', () => {
  const cloud = new FakeCloudData();

  function spustit(): StromService {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: CloudDataService, useValue: cloud }] });
    return TestBed.inject(StromService);
  }

  function cisla(): Record<string, number | undefined> {
    return Object.fromEntries(cloud.obsah<Strom>('stromy').map((s) => [s.id, s.cislo]));
  }

  beforeEach(async () => {
    cloud.vymazat();
    await cloud.ulozit('sady', [SAD]);
  });

  it('nový strom dostane další číslo v sadu', async () => {
    const service = spustit();

    await service.add(strom('a'));
    await service.add(strom('b'));

    expect(cisla()).toEqual({ a: 1, b: 2 });
  });

  it('číslo smazaného stromu se znovu nepoužije, dokud jsou vyšší', async () => {
    const service = spustit();
    await service.add(strom('a'));
    await service.add(strom('b'));
    await service.add(strom('c'));

    await service.remove('b');
    await service.add(strom('d'));

    expect(cisla()).toEqual({ a: 1, c: 3, d: 4 });
  });

  it('vrácený strom si nechá svoje číslo', async () => {
    const service = spustit();
    await service.add(strom('a'));
    const smazany = service.stromy()[0];

    await service.remove('a');
    await service.add(smazany);

    expect(cisla()).toEqual({ a: 1 });
  });

  it('stromy uložené před čísly je dostanou při načtení podle pořadí přidání', async () => {
    await cloud.ulozit('stromy', [
      strom('druhy', { createdAt: '2026-02' }),
      strom('prvni', { createdAt: '2026-01' }),
      strom('ocislovany', { cislo: 1, createdAt: '2026-03' }),
    ]);

    const service = spustit();
    await service.initialize();

    expect(cisla()).toEqual({ ocislovany: 1, prvni: 2, druhy: 3 });
  });
});
