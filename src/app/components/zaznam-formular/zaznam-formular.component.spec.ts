import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ModalController, provideIonicAngular } from '@ionic/angular';
import { vi } from 'vitest';

import type { Zaznam } from '../../models/zaznam';
import { StromService } from '../../services/strom.service';
import { ZaznamService } from '../../services/zaznam.service';
import { formatDate, pridatDny } from '../../utils/datum';

import { ZaznamFormularComponent, precistCislo } from './zaznam-formular.component';

describe('ZaznamFormularComponent', () => {
  const dismiss = vi.fn().mockResolvedValue(true);
  const dnes = formatDate(new Date());

  function vytvorit(
    props: Partial<Pick<ZaznamFormularComponent, 'zaznam' | 'vychozi' | 'zUkolu'>> = {},
    zaznamy: Zaznam[] = [],
  ): { component: ZaznamFormularComponent; html: HTMLElement } {
    dismiss.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideIonicAngular(),
        { provide: ModalController, useValue: { dismiss } },
        { provide: StromService, useValue: { stromyAktivnihoSadu: signal([]) } },
        { provide: ZaznamService, useValue: { zaznamy: signal(zaznamy) } },
      ],
    });
    const fixture = TestBed.createComponent(ZaznamFormularComponent);
    Object.assign(fixture.componentInstance, props);
    fixture.detectChanges();
    return { component: fixture.componentInstance, html: fixture.nativeElement as HTMLElement };
  }

  function ulozeno(): Zaznam {
    expect(dismiss).toHaveBeenCalledWith(expect.anything(), 'confirm');
    return dismiss.mock.calls[0][0] as Zaznam;
  }

  it('přečte číslo s čárkou i tečkou', () => {
    expect(precistCislo('12,5')).toBe(12.5);
    expect(precistCislo(' 3.25 ')).toBe(3.25);
    expect(precistCislo(7)).toBe(7);
    expect(precistCislo('')).toBeNull();
    expect(precistCislo(null)).toBeNull();
    expect(precistCislo('abc')).toBeNaN();
  });

  it('uloží sklizeň s množstvím a jednotkou', () => {
    const { component } = vytvorit({ vychozi: { typ: 'Sklizeň', stromId: 'strom-1', sadId: 'sad' } });
    component.mnozstvi = '12,5';
    component.jednotka.set('bedny');

    component.ulozit();

    expect(ulozeno()).toMatchObject({
      typ: 'Sklizeň',
      stromId: 'strom-1',
      sadId: 'sad',
      datum: dnes,
      mnozstvi: 12.5,
      jednotka: 'bedny',
    });
  });

  it('výchozí jednotka je kg, jinak naposledy použitá', () => {
    expect(vytvorit({ vychozi: { typ: 'Sklizeň' } }).component.jednotka()).toBe('kg');
    TestBed.resetTestingModule();
    const posledni: Zaznam = {
      id: 'x',
      sadId: 'sad',
      typ: 'Sklizeň',
      datum: '2026-08-01',
      mnozstvi: 2,
      jednotka: 'kýble',
      createdAt: '',
    };
    expect(vytvorit({ vychozi: { typ: 'Sklizeň' } }, [posledni]).component.jednotka()).toBe('kýble');
  });

  it('nepovolí nulové, záporné ani přehnané množství', () => {
    const { component } = vytvorit({ vychozi: { typ: 'Sklizeň' } });
    for (const spatne of ['0', '-3', 'abc', '1000000']) {
      component.mnozstvi = spatne;
      component.ulozit();
    }
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('sklizeň jde zapsat i bez množství', () => {
    const { component } = vytvorit({ vychozi: { typ: 'Sklizeň' } });

    component.ulozit();

    expect(ulozeno()).not.toHaveProperty('mnozstvi');
    expect(ulozeno()).not.toHaveProperty('jednotka');
  });

  it('postřik uloží přípravek, dávku a ochrannou lhůtu a ukáže, od kdy sklízet', () => {
    const { component } = vytvorit({ vychozi: { typ: 'Postřik' } });
    component.pripravek = ' Kuprikol 50 ';
    component.davka = '30 g / 10 l';
    component.ochrannaLhuta.set('14');

    expect(component.sklizetOd()).toBe(pridatDny(dnes, 14).split('-').map(Number).reverse().join('. '));
    component.ulozit();

    expect(ulozeno()).toMatchObject({ pripravek: 'Kuprikol 50', davka: '30 g / 10 l', ochrannaLhuta: 14 });
  });

  it('nepovolí desetinnou ani příliš dlouhou lhůtu', () => {
    const { component } = vytvorit({ vychozi: { typ: 'Postřik' } });
    component.ochrannaLhuta.set('2,5');
    component.ulozit();
    component.ochrannaLhuta.set('400');
    component.ulozit();
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('údaje postřiku se k jinému typu neuloží', () => {
    const { component } = vytvorit({ vychozi: { typ: 'Postřik' } });
    component.pripravek = 'Kuprikol';
    component.ochrannaLhuta.set('7');
    component.typ.set('Řez');

    component.ulozit();

    expect(ulozeno()).not.toHaveProperty('pripravek');
    expect(ulozeno()).not.toHaveProperty('ochrannaLhuta');
  });

  it('klepnutí na dřív použitý přípravek doplní dávku i lhůtu', () => {
    const { component } = vytvorit({ vychozi: { typ: 'Postřik' } });

    component.vybratPripravek({
      id: 'p',
      sadId: 'sad',
      typ: 'Postřik',
      datum: '2026-05-01',
      pripravek: 'Delan',
      davka: '7 g',
      ochrannaLhuta: 21,
      createdAt: '',
    });

    expect([component.pripravek, component.davka, component.ochrannaLhuta()]).toEqual(['Delan', '7 g', 21]);
  });

  it('datum v budoucnu nepřevezme', () => {
    const { component } = vytvorit();
    const zmenit = (value: string): void =>
      component.onDatumChange(new CustomEvent('ionChange', { detail: { value } }));

    zmenit(pridatDny(dnes, 1));
    expect(component.datum()).toBe(dnes);
    zmenit('2024-04-01');
    expect(component.datum()).toBe('2024-04-01');
  });

  it('úprava zachová id, vazbu na úkol a datum vytvoření', () => {
    const puvodni: Zaznam = {
      id: 'z1',
      sadId: 'sad',
      typ: 'Sklizeň',
      datum: '2026-08-01',
      mnozstvi: 3,
      jednotka: 'kg',
      ukolId: 'u1',
      createdAt: '2026-08-01T10:00:00Z',
    };
    const { component } = vytvorit({ zaznam: puvodni });
    component.mnozstvi = 4;

    component.ulozit();

    expect(ulozeno()).toEqual({ ...puvodni, mnozstvi: 4 });
  });

  it('po odškrtnutí úkolu je místo zrušení „Přeskočit“', () => {
    const { component, html } = vytvorit({ vychozi: { typ: 'Sklizeň' }, zUkolu: true });

    expect(html.textContent).toContain('Přeskočit');
    void component.zrusit();
    expect(dismiss).toHaveBeenCalledWith(null, 'preskocit');
  });
});
