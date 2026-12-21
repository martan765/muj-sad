import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';

import type { Sad } from '../models/sad';
import type { Strom } from '../models/strom';
import type { Zaznam } from '../models/zaznam';
import { SadService } from '../services/sad.service';
import { StromService } from '../services/strom.service';
import { UkolService } from '../services/ukol.service';
import { ZaznamService } from '../services/zaznam.service';
import { ceskeDatum, formatDate, pridatDny } from '../utils/datum';

import { PrehledPage } from './prehled.page';

const SAD: Sad = { id: 's', nazev: 'Za domem', sirka: 40, vyska: 30, createdAt: '2026-11-01' };

function strom(id: string, data: Partial<Strom> = {}): Strom {
  return { id, sadId: 's', druh: 'Jabloň', odruda: id, datumVysadby: '2020-04-01', createdAt: '2026-11-01', ...data };
}

describe('PrehledPage', () => {
  function vytvorit(stromy: Strom[], zaznamy: Zaznam[] = []): { page: PrehledPage; html: HTMLElement } {
    TestBed.configureTestingModule({
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        {
          provide: StromService,
          useValue: {
            stromy: signal(stromy),
            stromyAktivnihoSadu: signal(stromy),
            initialized: signal(true),
            initialize: () => Promise.resolve(),
          },
        },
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
          provide: UkolService,
          useValue: {
            ukolyAktivnihoSadu: signal([
              {
                id: 'u',
                sadId: 's',
                typ: 'Řez',
                nazev: 'Zimní řez',
                termin: '2020-01-01',
                hotovo: false,
                createdAt: '',
              },
            ]),
            pocetPoTerminu: signal(1),
            initialize: () => Promise.resolve(),
          },
        },
        {
          provide: SadService,
          useValue: {
            aktivniSad: signal(SAD),
            bezSadu: signal(false),
            maSad: signal(true),
            initialized: signal(true),
            sady: signal([SAD]),
            polohaAktivnihoSadu: signal(null),
            initialize: () => Promise.resolve(),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(PrehledPage);
    fixture.detectChanges();
    return { page: fixture.componentInstance, html: fixture.nativeElement as HTMLElement };
  }

  it('ukáže kartu sadu s rozměry a výměrou', () => {
    const { html } = vytvorit([strom('a')]);

    const text = html.textContent ?? '';
    expect(text).toContain('Za domem');
    expect(text).toContain('40 × 30 m');
    expect(text).toMatch(/1\s200 m²/);
  });

  it('spočítá druhy a stromy k pozornosti', () => {
    const { page } = vytvorit([
      strom('a', { pozice: { x: 1, y: 1 } }),
      strom('b', { druh: 'Hrušeň', stav: 'Nemocný', pozice: { x: 2, y: 2 } }),
    ]);

    expect(page.druhy().map((d) => d.nazev)).toEqual(['Jabloň', 'Hrušeň']);
    expect(page.pozornost().map((p) => p.strom.id)).toEqual(['b']);
  });

  it('ukáže nejbližší úkoly a počet po termínu', () => {
    const { html } = vytvorit([strom('a')]);

    const text = html.textContent ?? '';
    expect(text).toContain('Zimní řez');
    expect(text).toContain('Po termínu: 1');
  });

  it('bez stromů nabídne přidání stromu', () => {
    const { html } = vytvorit([]);

    expect(html.textContent).toContain('V sadu zatím nejsou stromy');
  });

  it('ukáže sklizeň po letech, nejlepší strom a běžící ochrannou lhůtu', () => {
    const dnes = formatDate(new Date());
    const rok = Number(dnes.slice(0, 4));
    const { page, html } = vytvorit(
      [strom('Idared'), strom('Rubín')],
      [
        {
          id: 'z1',
          sadId: 's',
          stromId: 'Idared',
          typ: 'Sklizeň',
          datum: `${rok}-01-01`,
          mnozstvi: 30,
          jednotka: 'kg',
          createdAt: '1',
        },
        {
          id: 'z2',
          sadId: 's',
          stromId: 'Rubín',
          typ: 'Sklizeň',
          datum: `${rok}-01-01`,
          mnozstvi: 12,
          jednotka: 'kg',
          createdAt: '2',
        },
        {
          id: 'z3',
          sadId: 's',
          typ: 'Sklizeň',
          datum: `${rok - 1}-09-01`,
          mnozstvi: 21,
          jednotka: 'kg',
          createdAt: '3',
        },
        { id: 'z4', sadId: 's', typ: 'Postřik', datum: dnes, pripravek: 'Kuprikol', ochrannaLhuta: 7, createdAt: '4' },
      ],
    );

    expect(page.sklizen().map((r) => [r.rok, r.popis, r.podil])).toEqual([
      [rok, '42 kg', 1],
      [rok - 1, '21 kg', 0.5],
    ]);
    expect(page.nejlepsiStromy().stromy.map((n) => n.strom.id)).toEqual(['Idared', 'Rubín']);
    const text = html.textContent ?? '';
    expect(text).toContain('Ochranná lhůta');
    expect(text).toContain(`Sklízet až od ${ceskeDatum(pridatDny(dnes, 7))}`);
    expect(text).toContain('Kuprikol');
  });

  it('bez záznamů kartu sklizně ani lhůty neukazuje', () => {
    const { html } = vytvorit([strom('a')]);

    expect(html.textContent).not.toContain('Ochranná lhůta');
    expect(html.textContent).not.toContain('Sklizeň');
  });
});
