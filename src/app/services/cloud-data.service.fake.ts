import type { CloudDataService, Kolekce } from './cloud-data.service';

type Posluchac = (polozky: unknown[]) => void;

// Firestore v paměti pro testy - data se kopírují, aby se chovala jako po uložení na server.
// Posluchači dostanou nový obsah po každém zápisu, stejně jako u onSnapshot.
export class FakeCloudData implements Pick<CloudDataService, 'nacist' | 'sledovat' | 'ulozit' | 'smazat'> {
  private readonly kolekce = new Map<Kolekce, Map<string, unknown>>();
  private readonly posluchaci = new Map<Kolekce, Set<Posluchac>>();
  selhat = false;

  nacist<T>(kolekce: Kolekce): Promise<T[]> {
    if (this.selhat) {
      return Promise.reject(new Error('Firestore nedostupný'));
    }
    return Promise.resolve(this.obsah<T>(kolekce));
  }

  sledovat<T>(kolekce: Kolekce, naZmenu: (polozky: T[]) => void): Promise<() => void> {
    if (this.selhat) {
      return Promise.reject(new Error('Firestore nedostupný'));
    }
    const posluchac = naZmenu as Posluchac;
    const posluchaci = this.posluchaci.get(kolekce) ?? new Set<Posluchac>();
    this.posluchaci.set(kolekce, posluchaci);
    posluchaci.add(posluchac);
    posluchac(this.obsah(kolekce));
    return Promise.resolve(() => posluchaci.delete(posluchac));
  }

  ulozit<T extends { id: string }>(kolekce: Kolekce, polozky: T[]): Promise<void> {
    const data = this.data(kolekce);
    for (const polozka of polozky) {
      data.set(polozka.id, structuredClone(polozka));
    }
    this.oznamit(kolekce, polozky.length);
    return Promise.resolve();
  }

  smazat(kolekce: Kolekce, ids: string[]): Promise<void> {
    const data = this.data(kolekce);
    for (const id of ids) {
      data.delete(id);
    }
    this.oznamit(kolekce, ids.length);
    return Promise.resolve();
  }

  obsah<T>(kolekce: Kolekce): T[] {
    return [...this.data(kolekce).values()].map((polozka) => structuredClone(polozka) as T);
  }

  pocetPosluchacu(kolekce: Kolekce): number {
    return this.posluchaci.get(kolekce)?.size ?? 0;
  }

  vymazat(): void {
    this.kolekce.clear();
    this.posluchaci.clear();
    this.selhat = false;
  }

  private oznamit(kolekce: Kolekce, pocet: number): void {
    if (pocet === 0) {
      return;
    }
    for (const posluchac of this.posluchaci.get(kolekce) ?? []) {
      posluchac(this.obsah(kolekce));
    }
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
