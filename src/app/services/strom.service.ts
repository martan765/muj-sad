import { Injectable, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

import type { Strom } from '../models/strom';

@Injectable({
  providedIn: 'root',
})
export class StromService {
  private readonly storageKey = 'stromy';
  private readonly stromyState = signal<Strom[]>([]);
  private readonly initializedState = signal(false);
  private initializationPromise: Promise<void> | null = null;

  readonly stromy = this.stromyState.asReadonly();
  readonly initialized = this.initializedState.asReadonly();

  initialize(): Promise<void> {
    this.initializationPromise ??= this.load();
    return this.initializationPromise;
  }

  async add(strom: Strom): Promise<void> {
    await this.initialize();
    this.stromyState.update((stromy) => [strom, ...stromy]);
    await this.persist();
  }

  async update(strom: Strom): Promise<void> {
    await this.initialize();
    this.stromyState.update((stromy) => stromy.map((s) => (s.id === strom.id ? strom : s)));
    await this.persist();
  }

  async remove(id: string): Promise<void> {
    await this.initialize();
    this.stromyState.update((stromy) => stromy.filter((strom) => strom.id !== id));
    await this.persist();
  }

  private async load(): Promise<void> {
    try {
      const { value } = await Preferences.get({ key: this.storageKey });

      if (value === null) {
        this.stromyState.set([]);
        return;
      }

      const parsed: unknown = JSON.parse(value);

      if (!Array.isArray(parsed)) {
        throw new Error('Uložené stromy nemají očekávaný formát pole.');
      }

      this.stromyState.set(parsed as Strom[]);
    } catch (error) {
      console.error('Stromy se nepodařilo načíst.', error);
      this.stromyState.set([]);
    } finally {
      this.initializedState.set(true);
    }
  }

  private async persist(): Promise<void> {
    await Preferences.set({
      key: this.storageKey,
      value: JSON.stringify(this.stromyState()),
    });
  }
}
