import { Injectable, computed, inject, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

import type { Poloha, Sad } from '../models/sad';
import { VYCHOZI_ROZMERY_SADU } from '../models/sad';
import { nacistStaraData, odNejstarsiho, smazatStaraData } from '../utils/stara-data';

import { CloudDataService } from './cloud-data.service';

export const VYCHOZI_NAZEV_SADU = 'Můj sad';

@Injectable({
  providedIn: 'root',
})
export class SadService {
  private readonly cloud = inject(CloudDataService);
  private readonly storageKey = 'sady';
  // vybraný sad je nastavení zařízení, ne data, takže zůstává v Preferences
  private readonly aktivniKey = 'aktivniSad';
  private readonly sadyState = signal<Sad[]>([]);
  private readonly aktivniIdState = signal<string | null>(null);
  private readonly initializedState = signal(false);
  private initializationPromise: Promise<void> | null = null;

  readonly sady = this.sadyState.asReadonly();
  readonly initialized = this.initializedState.asReadonly();

  // když uložené id neexistuje, vezme se první sad
  readonly aktivniSad = computed<Sad | null>(() => {
    const sady = this.sadyState();
    return sady.find((sad) => sad.id === this.aktivniIdState()) ?? sady[0] ?? null;
  });

  readonly aktivniSadId = computed(() => this.aktivniSad()?.id ?? null);

  readonly polohaAktivnihoSadu = computed(() => {
    const sad = this.aktivniSad();
    return sad ? this.polohaSadu(sad) : null;
  });

  // vlastní poloha, nebo poloha propojeného sadu
  polohaSadu(sad: Sad): Poloha | null {
    if (sad.polohaZeSadu) {
      const zdroj = this.sadyState().find((s) => s.id === sad.polohaZeSadu);
      return zdroj?.poloha ?? sad.poloha ?? null;
    }
    return sad.poloha ?? null;
  }

  initialize(): Promise<void> {
    this.initializationPromise ??= this.load();
    return this.initializationPromise;
  }

  async add(sad: Sad): Promise<void> {
    await this.initialize();
    this.sadyState.update((sady) => [...sady, sad]);
    await this.cloud.ulozit('sady', [sad]);
  }

  async update(sad: Sad): Promise<void> {
    await this.initialize();
    this.sadyState.update((sady) => sady.map((s) => (s.id === sad.id ? sad : s)));
    await this.cloud.ulozit('sady', [sad]);
  }

  // poslední sad smazat nejde, stromy maže volající
  async remove(id: string): Promise<boolean> {
    await this.initialize();
    const sady = this.sadyState();
    if (sady.length <= 1 || !sady.some((sad) => sad.id === id)) {
      return false;
    }

    // sady propojené s mazaným sadem si jeho polohu nechají jako vlastní
    const mazany = sady.find((sad) => sad.id === id)!;
    const zbyle = sady
      .filter((sad) => sad.id !== id)
      .map((sad) => {
        if (sad.polohaZeSadu !== id) {
          return sad;
        }
        const { polohaZeSadu: _, ...bezPropojeni } = sad;
        return mazany.poloha ? { ...bezPropojeni, poloha: mazany.poloha } : bezPropojeni;
      });
    this.sadyState.set(zbyle);
    await this.cloud.smazat('sady', [id]);

    if (this.aktivniIdState() === id) {
      await this.nastavitAktivni(zbyle[0].id);
    }
    return true;
  }

  async nastavitAktivni(id: string): Promise<void> {
    await this.initialize();
    if (!this.sadyState().some((sad) => sad.id === id)) {
      return;
    }
    this.aktivniIdState.set(id);
    await Preferences.set({ key: this.aktivniKey, value: id });
  }

  // Prázdný cloud může znamenat dvě věci: buď appka běžela dřív jen s Preferences
  // (pak sady převezmeme), nebo je to úplně nový uživatel (pak založíme Můj sad).
  private async load(): Promise<void> {
    try {
      const [sady, { value: aktivniId }] = await Promise.all([
        this.cloud.nacist<Sad>('sady'),
        Preferences.get({ key: this.aktivniKey }),
      ]);
      this.aktivniIdState.set(aktivniId);

      if (sady.length) {
        this.sadyState.set(sady.sort(odNejstarsiho));
        return;
      }

      const stare = await nacistStaraData<Sad>(this.storageKey);
      if (stare.length) {
        this.sadyState.set(stare);
        await this.cloud.ulozit('sady', stare);
        await smazatStaraData(this.storageKey);
      } else {
        await this.zalozitVychoziSad();
      }
    } catch (error) {
      // do cloudu tu radši nic nezapisujeme, jen ať appka nezůstane úplně prázdná
      console.error('Sady se nepodařilo načíst.', error);
      this.sadyState.set([this.novySad()]);
    } finally {
      this.initializedState.set(true);
    }
  }

  // první spuštění – založí Můj sad 40 × 30 m
  private async zalozitVychoziSad(): Promise<void> {
    const sad = this.novySad();
    this.sadyState.set([sad]);
    this.aktivniIdState.set(sad.id);
    await Promise.all([this.cloud.ulozit('sady', [sad]), Preferences.set({ key: this.aktivniKey, value: sad.id })]);
  }

  private novySad(): Sad {
    return {
      id: crypto.randomUUID(),
      nazev: VYCHOZI_NAZEV_SADU,
      ...VYCHOZI_ROZMERY_SADU,
      createdAt: new Date().toISOString(),
    };
  }
}
