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

  it('opětovným ťuknutím na podnož ji zruší', () => {
    const component = vytvorit();
    component.vybratPodnoz('M9');
    component.vybratPodnoz('M9');

    expect(component.podnoz).toBe('');
  });
});
