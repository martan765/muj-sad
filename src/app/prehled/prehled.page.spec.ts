import { TestBed } from '@angular/core/testing';

import { PrehledPage } from './prehled.page';

describe('PrehledPage', () => {
  it('should create', () => {
    const fixture = TestBed.createComponent(PrehledPage);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });
});
