import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { vi } from 'vitest';

import { SadDialogyService } from '../../services/sad-dialogy.service';

import { BezSaduComponent } from './bez-sadu.component';

describe('BezSaduComponent', () => {
  it('tlačítko Založit sad otevře formulář nového sadu', async () => {
    const pridat = vi.fn().mockResolvedValue(null);
    TestBed.configureTestingModule({
      providers: [provideIonicAngular(), { provide: SadDialogyService, useValue: { pridat } }],
    });
    const fixture = TestBed.createComponent(BezSaduComponent);
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('h2')?.textContent).toBe('Zatím nemáte žádný sad');

    html.querySelector<HTMLElement>('ion-button')!.click();
    await fixture.whenStable();
    expect(pridat).toHaveBeenCalled();
  });
});
