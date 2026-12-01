import { TestBed } from '@angular/core/testing';
import { ModalController, provideIonicAngular } from '@ionic/angular';
import { vi } from 'vitest';

import { SadFormularComponent } from './sad-formular.component';

describe('SadFormularComponent', () => {
  const dismiss = vi.fn().mockResolvedValue(true);

  function vytvorit(): SadFormularComponent {
    dismiss.mockClear();
    TestBed.configureTestingModule({
      providers: [provideIonicAngular(), { provide: ModalController, useValue: { dismiss } }],
    });
    const fixture = TestBed.createComponent(SadFormularComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('tlačítka − a + mění rozměr po metru a drží ho v rozsahu 1–500', () => {
    const component = vytvorit();

    component.zmenit('sirka', 1);
    expect(component.sirka).toBe(41);

    component.vyska = 1;
    component.zmenit('vyska', -1);
    expect(component.vyska).toBe(1);

    component.sirka = 500;
    component.zmenit('sirka', 1);
    expect(component.sirka).toBe(500);
  });

  it('neuloží sad bez názvu nebo s rozměrem mimo rozsah', () => {
    const component = vytvorit();
    component.nazev = 'Za domem';
    component.sirka = 900;

    component.ulozit();
    expect(dismiss).not.toHaveBeenCalled();

    component.sirka = 25;
    component.ulozit();
    expect(dismiss).toHaveBeenCalledWith(
      expect.objectContaining({ nazev: 'Za domem', sirka: 25, vyska: 30 }),
      'confirm',
    );
  });

  it('při úpravě zachová id sadu', () => {
    dismiss.mockClear();
    TestBed.configureTestingModule({
      providers: [provideIonicAngular(), { provide: ModalController, useValue: { dismiss } }],
    });
    const fixture = TestBed.createComponent(SadFormularComponent);
    fixture.componentInstance.sad = { id: 'puvodni', nazev: 'U chaty', sirka: 60, vyska: 20, createdAt: '2026-11-01' };
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.zmenit('vyska', 1);
    component.ulozit();

    expect(dismiss).toHaveBeenCalledWith(
      { id: 'puvodni', nazev: 'U chaty', sirka: 60, vyska: 21, createdAt: '2026-11-01' },
      'confirm',
    );
  });
});
