import { Injectable, computed, inject, signal } from '@angular/core';

import type { Ukol } from '../models/ukol';
import { formatDate } from '../utils/datum';
import { pristiTermin } from '../utils/opakovani';
import { nacistStaraData, odNejnovejsiho, smazatStaraData } from '../utils/stara-data';
import { pocetPoTerminu } from '../utils/terminy';

import { CloudDataService } from './cloud-data.service';
import { SadService } from './sad.service';

@Injectable({
  providedIn: 'root',
})
export class UkolService {
  private readonly sadService = inject(SadService);
  private readonly cloud = inject(CloudDataService);
  private readonly storageKey = 'ukoly';
  private readonly ukolyState = signal<Ukol[]>([]);
  private readonly initializedState = signal(false);
  private initializationPromise: Promise<void> | null = null;
  private odberZmen: (() => void) | null = null;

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
    this.initializationPromise ??= this.load().then(() => this.sledovatZmeny());
    return this.initializationPromise;
  }

  // po přihlášení do jiného účtu se změní UID, takže data načteme znovu od začátku
  async znovuNacist(): Promise<void> {
    this.odberZmen?.();
    this.odberZmen = null;
    this.initializationPromise = null;
    this.initializedState.set(false);
    await this.initialize();
  }

  // úkol bez sadId patří do aktivního sadu
  async add(ukol: Ukol): Promise<void> {
    await this.initialize();
    const novy = ukol.sadId ? ukol : { ...ukol, sadId: this.sadService.aktivniSadId() ?? '' };
    this.ukolyState.update((ukoly) => [novy, ...ukoly]);
    await this.cloud.ulozit('ukoly', [novy]);
  }

  async update(ukol: Ukol): Promise<void> {
    await this.initialize();
    this.ukolyState.update((ukoly) => ukoly.map((u) => (u.id === ukol.id ? ukol : u)));
    await this.cloud.ulozit('ukoly', [ukol]);
  }

  async remove(id: string): Promise<void> {
    await this.initialize();
    this.ukolyState.update((ukoly) => ukoly.filter((ukol) => ukol.id !== id));
    await this.cloud.smazat('ukoly', [id]);
  }

  // Vrací upravený úkol a u opakovaného i nově naplánovaný další.
  async prepnoutHotovo(id: string): Promise<{ ukol: Ukol; dalsi?: Ukol } | null> {
    await this.initialize();
    const ukol = this.ukolyState().find((u) => u.id === id);
    if (!ukol) {
      return null;
    }

    if (ukol.hotovo) {
      const { hotovoDne: _, navazujiciId, ...zbytek } = ukol;
      const upraveny: Ukol = { ...zbytek, hotovo: false };
      // další termín vznikl jen kvůli odškrtnutí, takže s vrácením zmizí (pokud ještě není hotový)
      const navazujici = this.ukolyState().find((u) => u.id === navazujiciId && !u.hotovo);
      await this.update(upraveny);
      if (navazujici) {
        await this.remove(navazujici.id);
      }
      return { ukol: upraveny };
    }

    const dnes = formatDate(new Date());
    const upraveny: Ukol = { ...ukol, hotovo: true, hotovoDne: dnes };
    if (!ukol.opakovani) {
      await this.update(upraveny);
      return { ukol: upraveny };
    }

    const { hotovoDne: _, navazujiciId: __, ...zaklad } = upraveny;
    const dalsi: Ukol = {
      ...zaklad,
      id: crypto.randomUUID(),
      hotovo: false,
      termin: pristiTermin(ukol.termin, ukol.opakovani, dnes),
      createdAt: new Date().toISOString(),
    };
    upraveny.navazujiciId = dalsi.id;
    this.ukolyState.update((ukoly) => [dalsi, ...ukoly.map((u) => (u.id === id ? upraveny : u))]);
    await this.cloud.ulozit('ukoly', [upraveny, dalsi]);
    return { ukol: upraveny, dalsi };
  }

  // při mazání stromu - vrací smazané úkoly, aby šly vrátit
  async removeStromu(stromId: string): Promise<Ukol[]> {
    await this.initialize();
    const smazane = this.ukolyState().filter((ukol) => ukol.stromId === stromId);
    if (smazane.length) {
      this.ukolyState.update((ukoly) => ukoly.filter((ukol) => ukol.stromId !== stromId));
      await this.cloud.smazat(
        'ukoly',
        smazane.map((ukol) => ukol.id),
      );
    }
    return smazane;
  }

  async removeSadu(sadId: string): Promise<void> {
    await this.initialize();
    const ids = this.ukolyState()
      .filter((ukol) => ukol.sadId === sadId)
      .map((ukol) => ukol.id);
    this.ukolyState.update((ukoly) => ukoly.filter((ukol) => ukol.sadId !== sadId));
    await this.cloud.smazat('ukoly', ids);
  }

  // vrátí dřív smazané úkoly (tlačítko Vrátit)
  async obnovit(ukoly: Ukol[]): Promise<void> {
    if (!ukoly.length) {
      return;
    }
    await this.initialize();
    const ids = new Set(ukoly.map((ukol) => ukol.id));
    this.ukolyState.update((stavajici) => [...ukoly, ...stavajici.filter((ukol) => !ids.has(ukol.id))]);
    await this.cloud.ulozit('ukoly', ukoly);
  }

  // Po načtení posloucháme změny, takže co se přidá na jiném zařízení, objeví se tu samo.
  private async sledovatZmeny(): Promise<void> {
    this.odberZmen?.();
    try {
      this.odberZmen = await this.cloud.sledovat<Ukol>('ukoly', (polozky) =>
        this.ukolyState.set(polozky.sort(odNejnovejsiho)),
      );
    } catch (error) {
      console.error('Sledování úkolů se nepodařilo spustit.', error);
    }
  }

  private async load(): Promise<void> {
    await this.sadService.initialize();
    try {
      let ukoly = await this.cloud.nacist<Ukol>('ukoly');

      // první spuštění s Firestore - úkoly z Preferences přesuneme do cloudu
      if (!ukoly.length) {
        ukoly = await nacistStaraData<Ukol>(this.storageKey);
        if (ukoly.length) {
          await this.cloud.ulozit('ukoly', ukoly);
          await smazatStaraData(this.storageKey);
        }
      }

      this.ukolyState.set(ukoly.sort(odNejnovejsiho));
    } catch (error) {
      console.error('Úkoly se nepodařilo načíst.', error);
      this.ukolyState.set([]);
    } finally {
      this.initializedState.set(true);
    }
  }
}
