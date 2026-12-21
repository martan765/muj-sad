import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';

import { NotifikaceService } from '../services/notifikace.service';
import { VYCHOZI_NASTAVENI } from '../utils/notifikace';

import { OAplikaciPage } from './o-aplikaci.page';

function notifikace(podporovano: boolean, zapnuto = false) {
  return {
    provide: NotifikaceService,
    useValue: {
      podporovano,
      nastaveni: signal({ ...VYCHOZI_NASTAVENI, zapnuto }),
      povoleno: signal(zapnuto ? false : null),
    },
  };
}

describe('OAplikaciPage', () => {
  it('ukáže název, verzi a autory', () => {
    TestBed.configureTestingModule({ providers: [provideIonicAngular(), provideRouter([]), notifikace(false)] });
    const fixture = TestBed.createComponent(OAplikaciPage);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Můj sad');
    expect(text).toContain(`Verze ${fixture.componentInstance.verze}`);
    expect(text).toContain('Martin Hábl');
    expect(text).toContain('Lukáš Šmach');
    expect(text).toContain('AP5PM');
    expect(text).toContain('Mapy.com');
  });

  it('nabízí volbu světlého a tmavého vzhledu', () => {
    TestBed.configureTestingModule({ providers: [provideIonicAngular(), provideRouter([]), notifikace(false)] });
    const fixture = TestBed.createComponent(OAplikaciPage);
    fixture.detectChanges();

    const volby = [...(fixture.nativeElement as HTMLElement).querySelectorAll('ion-segment-button')].map((b) =>
      b.textContent?.trim(),
    );
    expect(volby).toEqual(['Světlý', 'Tmavý', 'Systém']);
  });

  it('v prohlížeči upozorní, že upozornění fungují jen v telefonu', () => {
    TestBed.configureTestingModule({ providers: [provideIonicAngular(), provideRouter([]), notifikace(false)] });
    const fixture = TestBed.createComponent(OAplikaciPage);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('jen v aplikaci v telefonu');
    expect(text).not.toContain('Ranní souhrn');
  });

  it('v telefonu nabídne nastavení a upozorní na zakázaná oprávnění', () => {
    TestBed.configureTestingModule({ providers: [provideIonicAngular(), provideRouter([]), notifikace(true, true)] });
    const fixture = TestBed.createComponent(OAplikaciPage);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Ranní souhrn úkolů');
    expect(text).toContain('Konec ochranné lhůty');
    expect(text).toContain('v nastavení telefonu zakázaná');
    expect(fixture.componentInstance.hodnotaCasu()).toMatch(/T07:00:00$/);
  });
});
