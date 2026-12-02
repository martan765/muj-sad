import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import type { User } from 'firebase/auth';
import {
  EmailAuthProvider,
  linkWithCredential,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';

import { firebaseAuth } from '../firebase.client';

function firebaseAuthApi() {
  return {
    auth: firebaseAuth,
    credential: (email: string, heslo: string) => EmailAuthProvider.credential(email, heslo),
    linkWithCredential,
    sendPasswordResetEmail,
    signInAnonymously,
    signInWithEmailAndPassword,
    signOut,
  };
}

export type FirebaseAuthApi = ReturnType<typeof firebaseAuthApi>;

// Funkce Firebase dostáváme přes DI, takže je test může nahradit falešnými
// a nikdy se nestane, že by omylem zakládal účty ve skutečném projektu.
export const FIREBASE_AUTH_API = new InjectionToken<FirebaseAuthApi>('FIREBASE_AUTH_API', {
  providedIn: 'root',
  factory: firebaseAuthApi,
});

export interface Uzivatel {
  uid: string;
  email: string | null;
  anonymni: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class FirebaseAuthService {
  private readonly api = inject(FIREBASE_AUTH_API);
  // null = identitu ještě neznáme
  private readonly uzivatelState = signal<Uzivatel | null>(null);
  private signInPromise: Promise<string> | null = null;

  readonly uzivatel = this.uzivatelState.asReadonly();
  readonly userId = computed(() => this.uzivatelState()?.uid ?? null);
  readonly jeAnonymni = computed(() => this.uzivatelState()?.anonymni ?? true);

  // všichni volající čekají na stejné přihlášení
  initialize(): Promise<string> {
    this.signInPromise ??= this.signIn();
    return this.signInPromise;
  }

  // UID aktuálního uživatele - po přihlášení do jiného účtu se mění,
  // proto ho nebereme z initialize(), který si pamatuje to první
  async uid(): Promise<string> {
    await this.initialize();
    const user = this.api.auth.currentUser;
    if (!user) {
      throw new Error('Uživatel není přihlášený.');
    }
    return user.uid;
  }

  // Z anonymního účtu udělá účet s e-mailem. UID zůstane stejné,
  // takže všechno, co už je ve Firestore pod users/{uid}, k účtu patří dál.
  async registrovat(email: string, heslo: string): Promise<void> {
    await this.initialize();
    const user = this.api.auth.currentUser;
    if (!user) {
      throw new Error('Uživatel není přihlášený.');
    }
    const vysledek = await this.api.linkWithCredential(user, this.api.credential(email, heslo));
    this.nastavit(vysledek.user);
  }

  // Přihlášení do už existujícího účtu - tady se UID změní, data je pak potřeba načíst znovu
  async prihlasit(email: string, heslo: string): Promise<void> {
    await this.initialize();
    const vysledek = await this.api.signInWithEmailAndPassword(this.api.auth, email, heslo);
    this.nastavit(vysledek.user);
  }

  // Bez uživatele appka neumí ukládat, takže po odhlášení rovnou založíme nový anonymní účet
  async odhlasit(): Promise<void> {
    await this.initialize();
    await this.api.signOut(this.api.auth);
    const vysledek = await this.api.signInAnonymously(this.api.auth);
    this.nastavit(vysledek.user);
  }

  obnovitHeslo(email: string): Promise<void> {
    return this.api.sendPasswordResetEmail(this.api.auth, email);
  }

  private async signIn(): Promise<string> {
    // počkáme na obnovení uložené relace, jinak by currentUser byl null i u existujícího účtu
    await this.api.auth.authStateReady();

    let user = this.api.auth.currentUser;
    if (user === null) {
      const result = await this.api.signInAnonymously(this.api.auth);
      user = result.user;
    }

    this.nastavit(user);
    return user.uid;
  }

  // User z Firebase se mění „pod rukama“, do signálu si dáme vlastní kopii
  private nastavit(user: User): void {
    this.uzivatelState.set({ uid: user.uid, email: user.email, anonymni: user.isAnonymous });
  }
}
