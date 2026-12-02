import { Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';

import { FirebaseAuthService } from './services/firebase-auth.service';
import { VzhledService } from './services/vzhled.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
  private readonly auth = inject(FirebaseAuthService);
  private readonly vzhled = inject(VzhledService);

  constructor() {
    // světlý/tmavý režim co nejdřív, ať aplikace při startu neproblikne
    void this.vzhled.initialize();

    // přihlášení se rozběhne hned při startu, služby s daty pak čekají na stejný Promise
    this.auth.initialize().catch((error: unknown) => {
      console.error('Přihlášení se nezdařilo.', error);
    });
  }
}
