import { Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';

import { FirebaseAuthService } from './services/firebase-auth.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
  private readonly auth = inject(FirebaseAuthService);

  constructor() {
    // přihlášení se rozběhne hned při startu, služby s daty pak čekají na stejný Promise
    this.auth.initialize().catch((error: unknown) => {
      console.error('Přihlášení se nezdařilo.', error);
    });
  }
}
