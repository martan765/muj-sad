import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { VzhledService } from './vzhled.service';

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

describe('VzhledService', () => {
  const html = document.documentElement;

  beforeEach(() => {
    uloziste.clear();
    html.classList.remove('ion-palette-dark');
    TestBed.resetTestingModule();
  });

  it('bez uloženého nastavení se řídí systémem', async () => {
    const vzhled = TestBed.inject(VzhledService);
    await vzhled.initialize();

    expect(vzhled.rezim()).toBe('system');
    // v testech matchMedia vrací světlý režim
    expect(html.classList.contains('ion-palette-dark')).toBe(false);
  });

  it('tmavý režim přidá třídu a uloží se', async () => {
    const vzhled = TestBed.inject(VzhledService);
    await vzhled.initialize();
    await vzhled.nastavit('tmavy');

    expect(html.classList.contains('ion-palette-dark')).toBe(true);
    expect(uloziste.get('vzhled')).toBe('tmavy');
  });

  it('načte uložený režim po spuštění', async () => {
    uloziste.set('vzhled', 'tmavy');
    const vzhled = TestBed.inject(VzhledService);
    await vzhled.initialize();

    expect(vzhled.tmavy()).toBe(true);
    expect(html.classList.contains('ion-palette-dark')).toBe(true);
  });

  it('nesmysl v Preferences ignoruje', async () => {
    uloziste.set('vzhled', 'fialovy');
    const vzhled = TestBed.inject(VzhledService);
    await vzhled.initialize();

    expect(vzhled.rezim()).toBe('system');
  });
});
