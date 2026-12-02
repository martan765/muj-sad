import { TestBed } from '@angular/core/testing';

import { PrazdnyStavComponent } from './prazdny-stav.component';

describe('PrazdnyStavComponent', () => {
  function vytvorit(nastaveni: Record<string, unknown>): HTMLElement {
    const fixture = TestBed.createComponent(PrazdnyStavComponent);
    for (const [klic, hodnota] of Object.entries(nastaveni)) {
      fixture.componentRef.setInput(klic, hodnota);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('ukáže nadpis, text a obrázek', () => {
    const el = vytvorit({ ilustrace: 'stromy', nadpis: 'Žádné stromy', text: 'Přidejte první' });

    expect(el.querySelector('h2')?.textContent).toBe('Žádné stromy');
    expect(el.querySelector('p')?.textContent).toBe('Přidejte první');
    // obrázek je jen ozdoba, čtečka ho přeskočí
    expect(el.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelectorAll('svg .plod').length).toBeGreaterThan(0);
  });

  it('bez textu nevykreslí prázdný odstavec', () => {
    const el = vytvorit({ ilustrace: 'hotovo', nadpis: 'Nic' });

    expect(el.querySelector('p')).toBeNull();
  });
});
