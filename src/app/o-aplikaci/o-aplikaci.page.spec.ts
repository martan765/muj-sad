import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';

import { OAplikaciPage } from './o-aplikaci.page';

describe('OAplikaciPage', () => {
  it('ukáže název, verzi a autory', () => {
    TestBed.configureTestingModule({ providers: [provideIonicAngular(), provideRouter([])] });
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
    TestBed.configureTestingModule({ providers: [provideIonicAngular(), provideRouter([])] });
    const fixture = TestBed.createComponent(OAplikaciPage);
    fixture.detectChanges();

    const volby = [...(fixture.nativeElement as HTMLElement).querySelectorAll('ion-segment-button')].map((b) =>
      b.textContent?.trim(),
    );
    expect(volby).toEqual(['Světlý', 'Tmavý', 'Systém']);
  });
});
