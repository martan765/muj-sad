import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';

import type { Sad } from '../models/sad';
import type { Strom } from '../models/strom';
import { SadService } from '../services/sad.service';
import { StromService } from '../services/strom.service';
import { UkolService } from '../services/ukol.service';

import { PrehledPage } from './prehled.page';

const SAD: Sad = { id: 's', nazev: 'Za domem', sirka: 40, vyska: 30, createdAt: '2026-11-01' };

function strom(id: string, data: Partial<Strom> = {}): Strom {
  return { id, sadId: 's', druh: 'Jabloň', odruda: id, datumVysadby: '2020-04-01', createdAt: '2026-11-01', ...data };
}

describe('PrehledPage', () => {
  function vytvorit(stromy: Strom[]): { page: PrehledPage; html: HTMLElement } {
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
});
