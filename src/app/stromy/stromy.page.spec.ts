import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';

import type { Strom } from '../models/strom';
import { SadService } from '../services/sad.service';
import { StromService } from '../services/strom.service';

import { StromyPage } from './stromy.page';

const STROMY: Strom[] = [
  {
    id: '1',
    sadId: 'sad-1',
    druh: 'Jabloň',
    odruda: 'Golden Delicious',
    datumVysadby: '2020-04-10',
    podnoz: 'M9',
    createdAt: '2026-11-01T10:00:00.000Z',
  },
  {
    id: '2',
    sadId: 'sad-1',
    druh: 'Hrušeň',
    odruda: 'Konference',
    datumVysadby: '2024-03-15',
    poznamka: 'U plotu',
    createdAt: '2026-11-02T10:00:00.000Z',
  },
  {
    id: '3',
    sadId: 'sad-1',
    druh: 'Jabloň',
    odruda: 'Idared',
    datumVysadby: '2022-10-01',
    createdAt: '2026-11-03T10:00:00.000Z',
  },
];

describe('StromyPage', () => {
  function vytvorit(stromy: Strom[] = STROMY, bezSadu = false): { page: StromyPage; html: HTMLElement } {
    TestBed.configureTestingModule({
      providers: [
        provideIonicAngular(),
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
          provide: SadService,
          useValue: {
            aktivniSad: signal(null),
            sady: signal([]),
            bezSadu: signal(bezSadu),
            maSad: signal(!bezSadu),
            initialized: signal(true),
            initialize: () => Promise.resolve(),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(StromyPage);
    fixture.detectChanges();
    return { page: fixture.componentInstance, html: fixture.nativeElement as HTMLElement };
  }

  it('bez sadu místo seznamu nabídne založení sadu', () => {
    const { html } = vytvorit([], true);

    expect(html.querySelector('app-bez-sadu')).not.toBeNull();
    expect(html.textContent).toContain('Založit sad');
    expect(html.querySelector('ion-searchbar')).toBeNull();
  });

  it('vypíše stromy od nejnověji vysazeného', () => {
    const { page } = vytvorit();

    expect(page.viditelneStromy().map((s) => s.odruda)).toEqual(['Konference', 'Idared', 'Golden Delicious']);
  });

  it('nabídne filtr jen pro druhy, které v sadu jsou', () => {
    const { page } = vytvorit();

    expect(page.filtry()).toEqual([
      { druh: null, pocet: 3 },
      { druh: 'Jabloň', pocet: 2 },
      { druh: 'Hrušeň', pocet: 1 },
    ]);
  });

  it('filtruje podle druhu a opětovné ťuknutí filtr zruší', () => {
    const { page } = vytvorit();

    page.vybratDruh('Jabloň');
    expect(page.viditelneStromy().map((s) => s.id)).toEqual(['3', '1']);

    page.vybratDruh('Jabloň');
    expect(page.viditelneStromy()).toHaveLength(3);
  });

  it('hledá bez ohledu na velikost písmen a diakritiku', () => {
    const { page } = vytvorit();

    page.hledat.set('hrusen');
    expect(page.viditelneStromy().map((s) => s.id)).toEqual(['2']);

    page.hledat.set('plot');
    expect(page.viditelneStromy().map((s) => s.id)).toEqual(['2']);

    page.hledat.set('m9');
    expect(page.viditelneStromy().map((s) => s.id)).toEqual(['1']);
  });

  it('zobrazí datum výsadby česky', () => {
    const { page } = vytvorit();

    expect(page.datumVysadby(STROMY[0])).toBe('10. 4. 2020');
  });
});
