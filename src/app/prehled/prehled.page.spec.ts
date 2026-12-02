import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';

import { FirebaseAuthService } from '../services/firebase-auth.service';

import { PrehledPage } from './prehled.page';

describe('PrehledPage', () => {
  it('should create', () => {
    TestBed.configureTestingModule({
      providers: [provideIonicAngular(), { provide: FirebaseAuthService, useValue: { jeAnonymni: signal(true) } }],
    });
    const fixture = TestBed.createComponent(PrehledPage);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });
});
