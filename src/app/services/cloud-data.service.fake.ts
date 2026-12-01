import type { CloudDataService, Kolekce } from './cloud-data.service';

// Firestore v paměti pro testy – data se kopírují, aby se chovala jako po uložení na server
export class FakeCloudData implements Pick<CloudDataService, 'nacist' | 'ulozit' | 'smazat'> {
  private readonly kolekce = new Map<Kolekce, Map<string, unknown>>();
  selhat = false;

  nacist<T>(kolekce: Kolekce): Promise<T[]> {
    if (this.selhat) {
      return Promise.reject(new Error('Firestore nedostupný'));
    }
    return Promise.resolve(this.obsah<T>(kolekce));
  }

  ulozit<T extends { id: string }>(kolekce: Kolekce, polozky: T[]): Promise<void> {
    const data = this.data(kolekce);
    for (const polozka of polozky) {
      data.set(polozka.id, structuredClone(polozka));
    }
    return Promise.resolve();
  }

  smazat(kolekce: Kolekce, ids: string[]): Promise<void> {
    const data = this.data(kolekce);
    for (const id of ids) {
      data.delete(id);
    }
    return Promise.resolve();
  }

  obsah<T>(kolekce: Kolekce): T[] {
    return [...this.data(kolekce).values()].map((polozka) => structuredClone(polozka) as T);
  }

  vymazat(): void {
    this.kolekce.clear();
    this.selhat = false;
  }

  private data(kolekce: Kolekce): Map<string, unknown> {
    let data = this.kolekce.get(kolekce);
    if (!data) {
      data = new Map();
      this.kolekce.set(kolekce, data);
    }
    return data;
  }
}
