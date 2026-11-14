import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';

import { MapaPage } from './mapa.page';

describe('MapaPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideIonicAngular()],
    });
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(MapaPage);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });
});
