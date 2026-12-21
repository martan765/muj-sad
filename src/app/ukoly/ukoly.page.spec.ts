import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';

import type { Ukol } from '../models/ukol';
import type { Zaznam } from '../models/zaznam';
import { NotifikaceService } from '../services/notifikace.service';
import { SadService } from '../services/sad.service';
import { StromService } from '../services/strom.service';
import { UkolService } from '../services/ukol.service';
import { ZaznamService } from '../services/zaznam.service';
import { formatDate, pridatDny } from '../utils/datum';

import { UkolyPage } from './ukoly.page';

const dnes = formatDate(new Date());

function ukol(id: string, termin: string, hotovo = false): Ukol {
  return { id, sadId: 'sad-1', typ: 'Řez', nazev: `Úkol ${id}`, termin, hotovo, createdAt: '2026-11-01' };
}

describe('UkolyPage', () => {
  function vytvorit(ukoly: Ukol[], zaznamy: Zaznam[] = []): UkolyPage {
    TestBed.configureTestingModule({
      providers: [
        { provide: NotifikaceService, useValue: { nabidnout: () => Promise.resolve() } },
        provideIonicAngular(),
        {
          provide: UkolService,
          useValue: {
            ukolyAktivnihoSadu: signal(ukoly),
            initialized: signal(true),
            initialize: () => Promise.resolve(),
          },
        },
        { provide: StromService, useValue: { stromy: signal([]), initialize: () => Promise.resolve() } },
        {
          provide: ZaznamService,
          useValue: {
            zaznamy: signal([]),
            zaznamyAktivnihoSadu: signal(zaznamy),
            initialized: signal(true),
            initialize: () => Promise.resolve(),
          },
        },
        {
          provide: SadService,
          useValue: {
            aktivniSad: signal(null),
            sady: signal([]),
            bezSadu: signal(false),
            maSad: signal(true),
            initialized: signal(true),
            initialize: () => Promise.resolve(),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(UkolyPage);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('rozdělí nadcházející úkoly podle termínu a hotové dá zvlášť', () => {
    const page = vytvorit([
      ukol('a', pridatDny(dnes, -2)),
      ukol('b', dnes),
      ukol('c', pridatDny(dnes, 30)),
      ukol('d', dnes, true),
    ]);

    expect(page.skupiny().map((s) => s.nazev)).toEqual(['Po termínu', 'Dnes', 'Později']);
    expect(page.hotove().map((u) => u.id)).toEqual(['d']);
  });

  it('úkol bez stromu patří celému sadu', () => {
    const page = vytvorit([]);

    expect(page.nazevStromu(ukol('a', dnes))).toBe('Celý sad');
  });

  it('deník rozdělí záznamy po měsících, nejnovější nahoře', () => {
    const page = vytvorit(
      [],
      [
        { id: 'a', sadId: 'sad-1', typ: 'Řez', datum: '2026-03-02', createdAt: '1' },
        {
          id: 'b',
          sadId: 'sad-1',
          typ: 'Sklizeň',
          datum: '2026-09-10',
          mnozstvi: 5,
          jednotka: 'bedny',
          createdAt: '2',
        },
        { id: 'c', sadId: 'sad-1', typ: 'Postřik', datum: '2026-03-20', createdAt: '3' },
      ],
    );

    expect(page.denik().map((m) => [m.nazev, m.zaznamy.map((z) => z.id)])).toEqual([
      ['Září 2026', ['b']],
      ['Březen 2026', ['c', 'a']],
    ]);
    expect(page.popisZaznamu(page.denik()[0].zaznamy[0])).toBe('Sklizeň · 5 beden');
  });
});
