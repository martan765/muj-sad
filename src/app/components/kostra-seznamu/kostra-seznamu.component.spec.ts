import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';

import { KostraSeznamuComponent } from './kostra-seznamu.component';

describe('KostraSeznamuComponent', () => {
  it('vykreslí zadaný počet řádků', () => {
    TestBed.configureTestingModule({ providers: [provideIonicAngular()] });
    const fixture = TestBed.createComponent(KostraSeznamuComponent);
    fixture.componentRef.setInput('pocet', 3);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('ion-item').length).toBe(3);
    expect(el.querySelector('ion-list')?.getAttribute('aria-busy')).toBe('true');
  });
});
