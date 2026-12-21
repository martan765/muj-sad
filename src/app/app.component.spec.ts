import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ModalController } from '@ionic/angular';
import { vi } from 'vitest';

import { AppComponent, UVITANI_KEY } from './app.component';
import { FirebaseAuthService } from './services/firebase-auth.service';
import { NotifikaceService } from './services/notifikace.service';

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

describe('AppComponent', () => {
  const create = vi.fn().mockResolvedValue({
    present: () => Promise.resolve(),
    onDidDismiss: () => Promise.resolve({}),
  });

  async function spustit(anonymni: boolean): Promise<AppComponent> {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        // testy nesmí volat skutečný Firebase
        {
          provide: FirebaseAuthService,
          useValue: { jeAnonymni: signal(anonymni), initialize: () => Promise.resolve('test-uid') },
        },
        { provide: ModalController, useValue: { create } },
        { provide: NotifikaceService, useValue: { initialize: () => Promise.resolve() } },
      ],
    }).compileComponents();

    const app = TestBed.createComponent(AppComponent).componentInstance;
    await app.spusteno;
    return app;
  }

  beforeEach(() => {
    uloziste.clear();
    create.mockClear();
  });

  it('při prvním spuštění ukáže uvítání a příště už ne', async () => {
    await spustit(true);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ componentProps: { uvitani: true } }));
    expect(uloziste.get(UVITANI_KEY)).toBe('1');

    TestBed.resetTestingModule();
    create.mockClear();
    await spustit(true);
    expect(create).not.toHaveBeenCalled();
  });

  it('přihlášenému uživateli uvítání neukáže', async () => {
    await spustit(false);

    expect(create).not.toHaveBeenCalled();
  });
});
