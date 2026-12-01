import { Injectable, signal } from '@angular/core';
import { signInAnonymously } from 'firebase/auth';

import { firebaseAuth } from '../firebase.client';

@Injectable({
  providedIn: 'root',
})
export class FirebaseAuthService {
  // null = identitu ještě neznáme
  private readonly userIdState = signal<string | null>(null);
  private signInPromise: Promise<string> | null = null;

  readonly userId = this.userIdState.asReadonly();

  // všichni volající čekají na stejné přihlášení
  initialize(): Promise<string> {
    this.signInPromise ??= this.signIn();
    return this.signInPromise;
  }

  private async signIn(): Promise<string> {
    // počkáme na obnovení uložené relace, jinak by currentUser byl null i u existujícího účtu
    await firebaseAuth.authStateReady();

    let user = firebaseAuth.currentUser;
    if (user === null) {
      const result = await signInAnonymously(firebaseAuth);
      user = result.user;
    }

    this.userIdState.set(user.uid);
    return user.uid;
  }
}
