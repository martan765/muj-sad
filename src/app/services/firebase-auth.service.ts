import { Injectable, computed, signal } from '@angular/core';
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

export interface Uzivatel {
  uid: string;
  email: string | null;
  anonymni: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class FirebaseAuthService {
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

  // UID aktuálního uživatele – po přihlášení do jiného účtu se mění,
  // proto ho nebereme z initialize(), který si pamatuje to první
  async uid(): Promise<string> {
    await this.initialize();
    const user = firebaseAuth.currentUser;
    if (!user) {
      throw new Error('Uživatel není přihlášený.');
    }
    return user.uid;
  }

  // Z anonymního účtu udělá účet s e-mailem. UID zůstane stejné,
  // takže všechno, co už je ve Firestore pod users/{uid}, k účtu patří dál.
  async registrovat(email: string, heslo: string): Promise<void> {
    await this.initialize();
    const user = firebaseAuth.currentUser;
    if (!user) {
      throw new Error('Uživatel není přihlášený.');
    }
    const vysledek = await linkWithCredential(user, EmailAuthProvider.credential(email, heslo));
    this.nastavit(vysledek.user);
  }

  // Přihlášení do už existujícího účtu – tady se UID změní, data je pak potřeba načíst znovu
  async prihlasit(email: string, heslo: string): Promise<void> {
    await this.initialize();
    const vysledek = await signInWithEmailAndPassword(firebaseAuth, email, heslo);
    this.nastavit(vysledek.user);
  }

  // Bez uživatele appka neumí ukládat, takže po odhlášení rovnou založíme nový anonymní účet
  async odhlasit(): Promise<void> {
    await this.initialize();
    await signOut(firebaseAuth);
    const vysledek = await signInAnonymously(firebaseAuth);
    this.nastavit(vysledek.user);
  }

  obnovitHeslo(email: string): Promise<void> {
    return sendPasswordResetEmail(firebaseAuth, email);
  }

  private async signIn(): Promise<string> {
    // počkáme na obnovení uložené relace, jinak by currentUser byl null i u existujícího účtu
    await firebaseAuth.authStateReady();

    let user = firebaseAuth.currentUser;
    if (user === null) {
      const result = await signInAnonymously(firebaseAuth);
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
