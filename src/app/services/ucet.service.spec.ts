import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { FirebaseAuthService } from './firebase-auth.service';
import { SadService } from './sad.service';
import { StromService } from './strom.service';
import { UcetService } from './ucet.service';
import { UkolService } from './ukol.service';
import { ZaznamService } from './zaznam.service';

describe('UcetService', () => {
  const poradi: string[] = [];
  const auth = {
    registrovat: vi.fn(() => Promise.resolve()),
    prihlasit: vi.fn(() => Promise.resolve()),
    odhlasit: vi.fn(() => Promise.resolve()),
  };
  const nacitani = (nazev: string) => ({
    znovuNacist: vi.fn(() => {
      poradi.push(nazev);
      return Promise.resolve();
    }),
  });
  let sady: ReturnType<typeof nacitani>;
  let service: UcetService;

  beforeEach(() => {
    vi.clearAllMocks();
    poradi.length = 0;
    sady = nacitani('sady');
    TestBed.configureTestingModule({
      providers: [
        { provide: FirebaseAuthService, useValue: auth },
        { provide: SadService, useValue: sady },
        { provide: StromService, useValue: nacitani('stromy') },
        { provide: UkolService, useValue: nacitani('ukoly') },
        { provide: ZaznamService, useValue: nacitani('zaznamy') },
      ],
    });
    service = TestBed.inject(UcetService);
  });

  it('registrace data znovu nenačítá, UID se nemění', async () => {
    await service.registrovat('a@b.cz', 'heslo123');

    expect(auth.registrovat).toHaveBeenCalledWith('a@b.cz', 'heslo123');
    expect(poradi).toEqual([]);
  });

  it('po přihlášení načte data účtu, nejdřív sady', async () => {
    await service.prihlasit('a@b.cz', 'heslo123');

    expect(poradi[0]).toBe('sady');
    expect([...poradi].sort()).toEqual(['sady', 'stromy', 'ukoly', 'zaznamy']);
  });

  it('po odhlášení taky načte data znovu', async () => {
    await service.odhlasit();

    expect(auth.odhlasit).toHaveBeenCalled();
    expect(poradi).toHaveLength(4);
  });

  it('když přihlášení selže, data se nesahají', async () => {
    auth.prihlasit.mockRejectedValueOnce({ code: 'auth/invalid-credential' });

    await expect(service.prihlasit('a@b.cz', 'spatne')).rejects.toEqual({ code: 'auth/invalid-credential' });
    expect(sady.znovuNacist).not.toHaveBeenCalled();
  });
});
