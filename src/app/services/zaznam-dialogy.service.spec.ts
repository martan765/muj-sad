import { TestBed } from '@angular/core/testing';
import { ModalController, ToastController, provideIonicAngular } from '@ionic/angular';
import { vi } from 'vitest';

import type { Ukol } from '../models/ukol';
import type { Zaznam } from '../models/zaznam';

import { ZaznamDialogyService } from './zaznam-dialogy.service';
import { ZaznamService } from './zaznam.service';

const UKOL: Ukol = {
  id: 'u1',
  sadId: 'sad',
  stromId: 'strom-1',
  typ: 'Řez',
  nazev: 'Zimní řez jabloní',
  termin: '2026-02-10',
  hotovo: true,
  hotovoDne: '2026-02-12',
  createdAt: '',
};

describe('ZaznamDialogyService - odškrtnutý úkol', () => {
  let service: ZaznamDialogyService;
  const add = vi.fn((zaznam: Zaznam) => Promise.resolve(zaznam));
  let vysledekFormulare: { data?: Zaznam; role?: string };
  const create = vi.fn(() =>
    Promise.resolve({ present: () => Promise.resolve(), onWillDismiss: () => Promise.resolve(vysledekFormulare) }),
  );

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideIonicAngular(),
        { provide: ZaznamService, useValue: { add, initialize: () => Promise.resolve() } },
        { provide: ModalController, useValue: { create } },
        { provide: ToastController, useValue: { create: () => Promise.resolve({ present: () => Promise.resolve() }) } },
      ],
    });
    service = TestBed.inject(ZaznamDialogyService);
  });

  it('řez zapíše rovnou, bez formuláře, s datem odškrtnutí a názvem úkolu', async () => {
    const zaznam = await service.zUkolu(UKOL);

    expect(create).not.toHaveBeenCalled();
    expect(zaznam).toMatchObject({
      sadId: 'sad',
      stromId: 'strom-1',
      typ: 'Řez',
      datum: '2026-02-12',
      poznamka: 'Zimní řez jabloní',
      ukolId: 'u1',
    });
  });

  it('název stejný jako typ do poznámky nedává', async () => {
    const zaznam = await service.zUkolu({ ...UKOL, nazev: 'Řez' });

    expect(zaznam).not.toHaveProperty('poznamka');
  });

  it('u sklizně se zeptá na množství a uloží, co uživatel vyplnil', async () => {
    vysledekFormulare = {
      data: { id: 'z', sadId: 'sad', typ: 'Sklizeň', datum: '2026-09-01', mnozstvi: 20, createdAt: '' },
      role: 'confirm',
    };

    const zaznam = await service.zUkolu({ ...UKOL, typ: 'Sklizeň', nazev: 'Sklizeň' });

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ componentProps: expect.objectContaining({ zUkolu: true }) }),
    );
    expect(zaznam.mnozstvi).toBe(20);
  });

  it('přeskočení formuláře zapíše aspoň to, že se to udělalo', async () => {
    vysledekFormulare = { role: 'preskocit' };

    const zaznam = await service.zUkolu({ ...UKOL, typ: 'Postřik', nazev: 'Postřik' });

    expect(zaznam).toMatchObject({ typ: 'Postřik', ukolId: 'u1' });
    expect(zaznam).not.toHaveProperty('pripravek');
    expect(add).toHaveBeenCalledTimes(1);
  });
});
