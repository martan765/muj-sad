import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ModalController, ToastController, provideIonicAngular } from '@ionic/angular';
import { vi } from 'vitest';

import { LIMITY } from '../../models/limity';
import type { Sad } from '../../models/sad';
import { MapyCzService } from '../../services/mapy-cz.service';
import { ChybaPolohy, PolohaService } from '../../services/poloha.service';
import { SadService } from '../../services/sad.service';

import { SadFormularComponent } from './sad-formular.component';

describe('SadFormularComponent', () => {
  const dismiss = vi.fn().mockResolvedValue(true);
  const aktualniPoloha = vi.fn();
  const toastCreate = vi.fn().mockResolvedValue({ present: () => Promise.resolve() });
  // bez mocku by test po GPS volal skutečné Mapy.cz a při pomalé síti padal na timeout
  const adresaZPolohy = vi.fn();
  const SOUSED: Sad = {
    id: 'soused',
    nazev: 'Za domem',
    sirka: 20,
    vyska: 20,
    poloha: { lat: 49.2, lng: 17.6 },
    createdAt: '2026-11-01',
  };

  function vytvorit(): SadFormularComponent {
    vi.clearAllMocks();
    adresaZPolohy.mockResolvedValue('Nad Stráněmi 4511, Zlín');
    TestBed.configureTestingModule({
      providers: [
        provideIonicAngular(),
        { provide: ModalController, useValue: { dismiss } },
        { provide: ToastController, useValue: { create: toastCreate } },
        { provide: PolohaService, useValue: { aktualniPoloha } },
        { provide: MapyCzService, useValue: { maKlic: true, adresaZPolohy, hledat: vi.fn().mockResolvedValue([]) } },
        { provide: SadService, useValue: { sady: signal([SOUSED]) } },
      ],
    });
    const fixture = TestBed.createComponent(SadFormularComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('tlačítka - a + mění rozměr po metru a drží ho v rozsahu 1-500', () => {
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
    component.nazev = 'Na kopci';
    component.sirka = 900;

    component.ulozit();
    expect(dismiss).not.toHaveBeenCalled();

    component.sirka = 25;
    component.ulozit();
    expect(dismiss).toHaveBeenCalledWith(
      expect.objectContaining({ nazev: 'Na kopci', sirka: 25, vyska: 30 }),
      'confirm',
    );
  });

  it('neuloží druhý sad se stejným názvem, vlastní název při úpravě ano', () => {
    const component = vytvorit();
    component.nazev = ' za DOMEM';

    component.ulozit();
    expect(dismiss).not.toHaveBeenCalled();
    expect(component.chybaNazvu()).toBe('Sad s tímto názvem už máte.');

    // úprava sadu „Za domem“ - stejný název je jeho vlastní
    component.sad = SOUSED;
    component.ulozit();
    expect(dismiss).toHaveBeenCalledWith(expect.objectContaining({ id: 'soused', nazev: 'za DOMEM' }), 'confirm');
  });

  it('název a poznámka mají limit délky s počítadlem', () => {
    vytvorit();
    const fixture = TestBed.createComponent(SadFormularComponent);
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    const nazev = html.querySelector('ion-input[name="nazev"]') as HTMLIonInputElement;
    const poznamka = html.querySelector('ion-textarea[name="poznamka"]') as HTMLIonTextareaElement;

    expect(nazev.maxlength).toBe(LIMITY.nazevSadu);
    expect(nazev.counter).toBe(true);
    expect(poznamka.maxlength).toBe(LIMITY.poznamka);
  });

  it('aktuální poloha se uloží se sadem a jde smazat', async () => {
    const component = vytvorit();
    aktualniPoloha.mockResolvedValue({ lat: 49.22654, lng: 17.66701 });
    component.nazev = 'Na kopci';

    await component.pouzitAktualniPolohu();
    expect(component.popisPolohy(component.poloha()!)).toBe('49,22654° s. š., 17,66701° v. d.');
    expect(component.adresa()).toBe('Nad Stráněmi 4511, Zlín');

    component.ulozit();
    expect(dismiss.mock.calls[0][0]).toMatchObject({ poloha: { lat: 49.22654, lng: 17.66701 } });

    component.smazatPolohu();
    component.ulozit();
    expect(dismiss.mock.calls[1][0]).not.toHaveProperty('poloha');
  });

  it('odmítnutí oprávnění vysvětlí v hlášce', async () => {
    const component = vytvorit();
    aktualniPoloha.mockRejectedValue(new ChybaPolohy('Přístup k poloze byl odmítnut.'));

    await component.pouzitAktualniPolohu();

    expect(component.poloha()).toBeNull();
    expect(component.hledamPolohu()).toBe(false);
    expect(toastCreate).toHaveBeenCalledWith(expect.objectContaining({ message: 'Přístup k poloze byl odmítnut.' }));
  });

  it('poloha jde převzít ze sousedního sadu', () => {
    const component = vytvorit();
    component.nazev = 'U chaty';
    expect(component.mozneZdroje().map((s) => s.id)).toEqual(['soused']);

    component.onZdrojPolohy(new CustomEvent('ionChange', { detail: { value: 'soused' } }));
    component.ulozit();

    expect(dismiss.mock.calls[0][0]).toMatchObject({ polohaZeSadu: 'soused' });
    expect(dismiss.mock.calls[0][0]).not.toHaveProperty('poloha');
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
