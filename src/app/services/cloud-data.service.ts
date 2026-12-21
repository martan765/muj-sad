import { Injectable, inject } from '@angular/core';
import type { WriteBatch } from 'firebase/firestore';
import { collection, doc, getDocs, onSnapshot, writeBatch } from 'firebase/firestore';

import { firestore } from '../firebase.client';

import { FirebaseAuthService } from './firebase-auth.service';

export type Kolekce = 'sady' | 'stromy' | 'ukoly' | 'zaznamy';

// Jediné místo, které mluví s Firestore. Data jsou v users/{uid}/{kolekce}/{id},
// takže každý uživatel má svoje a pravidla databáze hlídají, aby nikdo nečetl cizí.
@Injectable({
  providedIn: 'root',
})
export class CloudDataService {
  private readonly auth = inject(FirebaseAuthService);

  async nacist<T>(kolekce: Kolekce): Promise<T[]> {
    const uid = await this.auth.uid();
    const snapshot = await getDocs(collection(firestore, 'users', uid, kolekce));
    return snapshot.docs.map((dokument) => dokument.data() as T);
  }

  // Živý posluchač - Firestore zavolá naZmenu hned s aktuálním obsahem a pak po každé změně,
  // ať už z tohohle zařízení, nebo z jiného. Vrací funkci, která poslouchání ukončí.
  async sledovat<T>(kolekce: Kolekce, naZmenu: (polozky: T[]) => void): Promise<() => void> {
    const uid = await this.auth.uid();
    return onSnapshot(
      collection(firestore, 'users', uid, kolekce),
      (snapshot) => naZmenu(snapshot.docs.map((dokument) => dokument.data() as T)),
      // typicky po přihlášení do jiného účtu, starý posluchač pak už nemá práva
      (error) => console.warn(`Sledování „${kolekce}“ skončilo.`, error),
    );
  }

  async ulozit<T extends { id: string }>(kolekce: Kolekce, polozky: T[]): Promise<void> {
    await this.zapsat(kolekce, polozky.length, (batch, uid) => {
      for (const polozka of polozky) {
        batch.set(doc(firestore, 'users', uid, kolekce, polozka.id), { ...polozka });
      }
    });
  }

  async smazat(kolekce: Kolekce, ids: string[]): Promise<void> {
    await this.zapsat(kolekce, ids.length, (batch, uid) => {
      for (const id of ids) {
        batch.delete(doc(firestore, 'users', uid, kolekce, id));
      }
    });
  }

  // Na potvrzení ze serveru schválně nečekáme. Offline by commit() doběhl až po připojení
  // a appka by mezitím visela. Firestore změnu hned zapíše do lokální cache a odešle ji sám.
  private async zapsat(kolekce: Kolekce, pocet: number, pripravit: (batch: WriteBatch, uid: string) => void) {
    if (pocet === 0) {
      return;
    }
    try {
      const uid = await this.auth.uid();
      const batch = writeBatch(firestore);
      pripravit(batch, uid);
      batch.commit().catch((error: unknown) => console.error(`Zápis do „${kolekce}“ selhal.`, error));
    } catch (error) {
      console.error(`Zápis do „${kolekce}“ selhal.`, error);
    }
  }
}
