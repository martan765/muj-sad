import { TestBed } from '@angular/core/testing';
import { ModalController, provideIonicAngular } from '@ionic/angular';
import { vi } from 'vitest';

import { PridatStromComponent } from './pridat-strom.component';

describe('PridatStromComponent', () => {
  const dismiss = vi.fn().mockResolvedValue(true);

  beforeEach(() => {
    dismiss.mockClear();
    TestBed.configureTestingModule({
      providers: [provideIonicAngular(), { provide: ModalController, useValue: { dismiss } }],
    });
  });

  function vytvorit(): PridatStromComponent {
    const fixture = TestBed.createComponent(PridatStromComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('neuloží strom bez odrůdy', () => {
    const component = vytvorit();
    component.odruda = '   ';

    component.ulozit();

    expect(dismiss).not.toHaveBeenCalled();
  });

  it('vrátí vyplněný strom a vynechá prázdná nepovinná pole', () => {
    const component = vytvorit();
    component.vybratDruh('Hrušeň');
    component.odruda = '  Konference ';
    component.vybratPodnoz('Kdoule MA');

    component.ulozit();

    expect(dismiss).toHaveBeenCalledWith(
      expect.objectContaining({
        druh: 'Hrušeň',
        odruda: 'Konference',
        podnoz: 'Kdoule MA',
        datumVysadby: component.dnes,
      }),
      'confirm',
    );
    expect(dismiss.mock.calls[0][0]).not.toHaveProperty('poznamka');
  });

  it('datum výsadby v budoucnu nebo před rokem 1950 nepřevezme', () => {
    const component = vytvorit();
    const zmenit = (value: string): void =>
      component.onDatumChange(new CustomEvent('ionChange', { detail: { value } }));

    zmenit('2020-04-10T00:00:00');
    expect(component.datumVysadby()).toBe('2020-04-10');

    zmenit('2999-01-01');
    zmenit('1949-12-31');
    expect(component.datumVysadby()).toBe('2020-04-10');
  });

  it('opětovným ťuknutím na podnož ji zruší', () => {
    const component = vytvorit();
    component.vybratPodnoz('M9');
    component.vybratPodnoz('M9');

    expect(component.podnoz).toBe('');
  });

  it('v režimu úprav předvyplní strom a zachová ID, datum vytvoření i pozici', () => {
    const fixture = TestBed.createComponent(PridatStromComponent);
    const component = fixture.componentInstance;
    component.strom = {
      id: 'puvodni',
      sadId: 'sad-1',
      druh: 'Švestka',
      odruda: 'Čačanská',
      datumVysadby: '2019-03-01',
      stav: 'Nemocný',
      pozice: { x: 3, y: 4 },
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    fixture.detectChanges();

    expect(component.upravuji()).toBe(true);
    expect(component.odruda).toBe('Čačanská');

    component.vybratStav('Zdravý');
    component.ulozit();

    expect(dismiss).toHaveBeenCalledWith(
      {
        id: 'puvodni',
        sadId: 'sad-1',
        druh: 'Švestka',
        odruda: 'Čačanská',
        datumVysadby: '2019-03-01',
        stav: 'Zdravý',
        pozice: { x: 3, y: 4 },
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      'confirm',
    );
  });

  it('nový strom dostane pozici z mapy', () => {
    const fixture = TestBed.createComponent(PridatStromComponent);
    const component = fixture.componentInstance;
    component.pozice = { x: 12.5, y: 7 };
    fixture.detectChanges();
    component.odruda = 'Rubín';

    component.ulozit();

    expect(dismiss.mock.calls[0][0]).toMatchObject({ odruda: 'Rubín', stav: 'Zdravý', pozice: { x: 12.5, y: 7 } });
  });
});
