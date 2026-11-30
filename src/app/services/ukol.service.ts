import { Injectable, computed, inject, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

import type { Ukol } from '../models/ukol';
import { formatDate } from '../utils/datum';
import { pocetPoTerminu } from '../utils/terminy';

import { SadService } from './sad.service';

@Injectable({
  providedIn: 'root',
})
export class UkolService {
  private readonly sadService = inject(SadService);
  private readonly storageKey = 'ukoly';
  private readonly ukolyState = signal<Ukol[]>([]);
  private readonly initializedState = signal(false);
  private initializationPromise: Promise<void> | null = null;

  readonly ukoly = this.ukolyState.asReadonly();
  readonly initialized = this.initializedState.asReadonly();

  // úkoly jen z vybraného sadu
  readonly ukolyAktivnihoSadu = computed(() => {
    const sadId = this.sadService.aktivniSadId();
    return this.ukolyState().filter((ukol) => ukol.sadId === sadId);
  });

  // pro badge na záložce
  readonly pocetPoTerminu = computed(() => pocetPoTerminu(this.ukolyAktivnihoSadu(), formatDate(new Date())));

  initialize(): Promise<void> {
    this.initializationPromise ??= this.load();
    return this.initializationPromise;
  }

  // úkol bez sadId patří do aktivního sadu
  async add(ukol: Ukol): Promise<void> {
    await this.initialize();
    const novy = ukol.sadId ? ukol : { ...ukol, sadId: this.sadService.aktivniSadId() ?? '' };
    this.ukolyState.update((ukoly) => [novy, ...ukoly]);
    await this.persist();
  }

  async update(ukol: Ukol): Promise<void> {
    await this.initialize();
    this.ukolyState.update((ukoly) => ukoly.map((u) => (u.id === ukol.id ? ukol : u)));
    await this.persist();
  }

  async remove(id: string): Promise<void> {
    await this.initialize();
    this.ukolyState.update((ukoly) => ukoly.filter((ukol) => ukol.id !== id));
    await this.persist();
  }

  async prepnoutHotovo(id: string): Promise<void> {
    await this.initialize();
    this.ukolyState.update((ukoly) =>
      ukoly.map((ukol) => {
        if (ukol.id !== id) {
          return ukol;
        }
        if (ukol.hotovo) {
          const { hotovoDne: _, ...zbytek } = ukol;
          return { ...zbytek, hotovo: false };
        }
        return { ...ukol, hotovo: true, hotovoDne: formatDate(new Date()) };
      }),
    );
    await this.persist();
  }

  // při mazání stromu – vrací smazané úkoly, aby šly vrátit
  async removeStromu(stromId: string): Promise<Ukol[]> {
    await this.initialize();
    const smazane = this.ukolyState().filter((ukol) => ukol.stromId === stromId);
    if (smazane.length) {
      this.ukolyState.update((ukoly) => ukoly.filter((ukol) => ukol.stromId !== stromId));
      await this.persist();
    }
    return smazane;
  }

  async removeSadu(sadId: string): Promise<void> {
    await this.initialize();
    this.ukolyState.update((ukoly) => ukoly.filter((ukol) => ukol.sadId !== sadId));
    await this.persist();
  }

  // vrátí dřív smazané úkoly (tlačítko Vrátit)
  async obnovit(ukoly: Ukol[]): Promise<void> {
    if (!ukoly.length) {
      return;
    }
    await this.initialize();
    const ids = new Set(ukoly.map((ukol) => ukol.id));
    this.ukolyState.update((stavajici) => [...ukoly, ...stavajici.filter((ukol) => !ids.has(ukol.id))]);
    await this.persist();
  }

  private async load(): Promise<void> {
    await this.sadService.initialize();
    try {
      const { value } = await Preferences.get({ key: this.storageKey });

      if (value === null) {
        this.ukolyState.set([]);
        return;
      }

      const parsed: unknown = JSON.parse(value);

      if (!Array.isArray(parsed)) {
        throw new Error('Uložené úkoly nemají očekávaný formát pole.');
      }

      this.ukolyState.set(parsed as Ukol[]);
    } catch (error) {
      console.error('Úkoly se nepodařilo načíst.', error);
      this.ukolyState.set([]);
    } finally {
      this.initializedState.set(true);
    }
  }

  private async persist(): Promise<void> {
    await Preferences.set({
      key: this.storageKey,
      value: JSON.stringify(this.ukolyState()),
    });
  }
}
