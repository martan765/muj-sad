import { Injectable, computed, inject, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

import type { Strom } from '../models/strom';

import { SadService } from './sad.service';

@Injectable({
  providedIn: 'root',
})
export class StromService {
  private readonly sadService = inject(SadService);
  private readonly storageKey = 'stromy';
  private readonly stromyState = signal<Strom[]>([]);
  private readonly initializedState = signal(false);
  private initializationPromise: Promise<void> | null = null;

  readonly stromy = this.stromyState.asReadonly();
  readonly initialized = this.initializedState.asReadonly();

  // stromy jen z vybraného sadu
  readonly stromyAktivnihoSadu = computed(() => {
    const sadId = this.sadService.aktivniSadId();
    return this.stromyState().filter((strom) => strom.sadId === sadId);
  });

  initialize(): Promise<void> {
    this.initializationPromise ??= this.load();
    return this.initializationPromise;
  }

  // strom bez sadId patří do aktivního sadu
  async add(strom: Strom): Promise<void> {
    await this.initialize();
    const novy = strom.sadId ? strom : { ...strom, sadId: this.sadService.aktivniSadId() ?? '' };
    this.stromyState.update((stromy) => [novy, ...stromy]);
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

  async removeVSadu(sadId: string): Promise<void> {
    await this.initialize();
    this.stromyState.update((stromy) => stromy.filter((strom) => strom.sadId !== sadId));
    await this.persist();
  }

  private async load(): Promise<void> {
    // nejdřív sady, jinak nevíme, který je aktivní
    await this.sadService.initialize();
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
      await this.prevestStareStromy().catch((error) => console.error('Převod starých stromů se nepodařil.', error));
    } catch (error) {
      console.error('Stromy se nepodařilo načíst.', error);
      this.stromyState.set([]);
    } finally {
      this.initializedState.set(true);
    }
  }

  // staré stromy bez sadId dáme do prvního sadu (Můj sad)
  private async prevestStareStromy(): Promise<void> {
    if (this.stromyState().every((strom) => strom.sadId)) {
      return;
    }
    const sadId = this.sadService.sady()[0]?.id;
    if (!sadId) {
      return;
    }
    this.stromyState.update((stromy) => stromy.map((strom) => (strom.sadId ? strom : { ...strom, sadId })));
    await this.persist();
  }

  private async persist(): Promise<void> {
    await Preferences.set({
      key: this.storageKey,
      value: JSON.stringify(this.stromyState()),
    });
  }
}
