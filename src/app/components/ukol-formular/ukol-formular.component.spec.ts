import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ModalController, provideIonicAngular } from '@ionic/angular';
import { vi } from 'vitest';

import { LIMITY } from '../../models/limity';
import { StromService } from '../../services/strom.service';

import { UkolFormularComponent } from './ukol-formular.component';

describe('UkolFormularComponent', () => {
  const dismiss = vi.fn().mockResolvedValue(true);

  function vytvorit(): { component: UkolFormularComponent; html: HTMLElement } {
    dismiss.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideIonicAngular(),
        { provide: ModalController, useValue: { dismiss } },
        { provide: StromService, useValue: { stromyAktivnihoSadu: signal([]) } },
      ],
    });
    const fixture = TestBed.createComponent(UkolFormularComponent);
    fixture.detectChanges();
    return { component: fixture.componentInstance, html: fixture.nativeElement as HTMLElement };
  }

  it('neuloží úkol bez názvu', () => {
    const { component } = vytvorit();
    component.nazev = '  ';

    component.ulozit();

    expect(dismiss).not.toHaveBeenCalled();
  });

  it('termín víc než 5 let dopředu nepřevezme', () => {
    const { component } = vytvorit();
    const zmenit = (value: string): void =>
      component.onTerminChange(new CustomEvent('ionChange', { detail: { value } }));

    zmenit(component.nejpozdejsiTermin);
    expect(component.termin()).toBe(component.nejpozdejsiTermin);

    zmenit('2999-01-01');
    expect(component.termin()).toBe(component.nejpozdejsiTermin);

    // termín v minulosti jde, úkol pak bude po termínu
    zmenit('2020-03-01');
    expect(component.termin()).toBe('2020-03-01');
  });

  it('název a poznámka mají limit délky', () => {
    const { html } = vytvorit();
    const nazev = html.querySelector('ion-input[name="nazev"]') as HTMLIonInputElement;
    const poznamka = html.querySelector('ion-textarea[name="poznamka"]') as HTMLIonTextareaElement;

    expect(nazev.maxlength).toBe(LIMITY.nazevUkolu);
    expect(poznamka.maxlength).toBe(LIMITY.poznamka);
  });
});
