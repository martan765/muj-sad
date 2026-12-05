import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ModalController, ToastController, provideIonicAngular } from '@ionic/angular';
import { vi } from 'vitest';

import { FirebaseAuthService } from '../../services/firebase-auth.service';
import { StromService } from '../../services/strom.service';
import { UcetService } from '../../services/ucet.service';
import { UkolService } from '../../services/ukol.service';

import { UcetComponent } from './ucet.component';

describe('UcetComponent', () => {
  const ucet = {
    registrovat: vi.fn(() => Promise.resolve()),
    prihlasit: vi.fn(() => Promise.resolve()),
    obnovitHeslo: vi.fn(() => Promise.resolve()),
  };
  const dismiss = vi.fn().mockResolvedValue(true);

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideIonicAngular(),
        { provide: UcetService, useValue: ucet },
        { provide: FirebaseAuthService, useValue: { jeAnonymni: signal(true), uzivatel: signal(null) } },
        { provide: StromService, useValue: { stromy: signal([]) } },
        { provide: UkolService, useValue: { ukoly: signal([]) } },
        { provide: ModalController, useValue: { dismiss } },
        {
          provide: ToastController,
          useValue: { create: vi.fn().mockResolvedValue({ present: () => Promise.resolve() }) },
        },
      ],
    });
  });

  function vytvorit(): UcetComponent {
    const fixture = TestBed.createComponent(UcetComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('bez e-mailu a hesla nic neodešle', async () => {
    const component = vytvorit();
    component.email = '   ';

    await component.odeslat();

    expect(component.chyba()).toBe('Vyplňte e-mail i heslo.');
    expect(ucet.registrovat).not.toHaveBeenCalled();
  });

  it('vytvoří účet s oříznutým e-mailem a zavře se', async () => {
    const component = vytvorit();
    component.email = ' martin@example.com ';
    component.heslo = 'tajneheslo';

    await component.odeslat();

    expect(ucet.registrovat).toHaveBeenCalledWith('martin@example.com', 'tajneheslo');
    expect(dismiss).toHaveBeenCalled();
  });

  it('chybu z Firebase ukáže česky a nechá formulář otevřený', async () => {
    ucet.prihlasit.mockRejectedValueOnce({ code: 'auth/invalid-credential' });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const component = vytvorit();
    component.zmenitRezim('prihlaseni');
    component.email = 'martin@example.com';
    component.heslo = 'spatne';

    await component.odeslat();

    expect(component.chyba()).toBe('Špatný e-mail nebo heslo.');
    expect(component.pracuji()).toBe(false);
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('v uvítání jde pokračovat bez účtu', () => {
    const fixture = TestBed.createComponent(UcetComponent);
    fixture.componentInstance.uvitani = true;
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Pokračovat bez účtu');
  });

  it('zapomenuté heslo bez e-mailu poradí, co vyplnit', async () => {
    const component = vytvorit();

    await component.zapomenuteHeslo();

    expect(ucet.obnovitHeslo).not.toHaveBeenCalled();
    expect(component.chyba()).toContain('Napište svůj e-mail');
  });
});
