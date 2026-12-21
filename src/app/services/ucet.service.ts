import { Injectable, inject } from '@angular/core';

import { FirebaseAuthService } from './firebase-auth.service';
import { SadService } from './sad.service';
import { StromService } from './strom.service';
import { UkolService } from './ukol.service';
import { ZaznamService } from './zaznam.service';

// Přihlášení + to, co se má stát s daty. Samotné FirebaseAuthService datové služby
// znát nemůže (ty přes CloudDataService závisí na ní), proto je to tady zvlášť.
@Injectable({
  providedIn: 'root',
})
export class UcetService {
  private readonly auth = inject(FirebaseAuthService);
  private readonly sadService = inject(SadService);
  private readonly stromService = inject(StromService);
  private readonly ukolService = inject(UkolService);
  private readonly zaznamService = inject(ZaznamService);

  // UID se nemění, data zůstávají, takže není co načítat
  registrovat(email: string, heslo: string): Promise<void> {
    return this.auth.registrovat(email, heslo);
  }

  async prihlasit(email: string, heslo: string): Promise<void> {
    await this.auth.prihlasit(email, heslo);
    await this.znovuNacistData();
  }

  async odhlasit(): Promise<void> {
    await this.auth.odhlasit();
    await this.znovuNacistData();
  }

  obnovitHeslo(email: string): Promise<void> {
    return this.auth.obnovitHeslo(email);
  }

  // nejdřív sady, stromy, úkoly a deník podle nich hledají aktivní sad
  private async znovuNacistData(): Promise<void> {
    await this.sadService.znovuNacist();
    await Promise.all([
      this.stromService.znovuNacist(),
      this.ukolService.znovuNacist(),
      this.zaznamService.znovuNacist(),
    ]);
  }
}
