import { Injectable, computed, inject, signal } from '@angular/core';

import type { Strom } from '../models/strom';
import { dalsiCislo, ocislovat } from '../utils/popis-stromu';
import { nacistStaraData, odNejnovejsiho, smazatStaraData } from '../utils/stara-data';

import { CloudDataService } from './cloud-data.service';
import { SadService } from './sad.service';

@Injectable({
  providedIn: 'root',
})
export class StromService {
  private readonly sadService = inject(SadService);
  private readonly cloud = inject(CloudDataService);
  private readonly storageKey = 'stromy';
  private readonly stromyState = signal<Strom[]>([]);
  private readonly initializedState = signal(false);
  private initializationPromise: Promise<void> | null = null;
  private odberZmen: (() => void) | null = null;

  readonly stromy = this.stromyState.asReadonly();
  readonly initialized = this.initializedState.asReadonly();

  // stromy jen z vybraného sadu
  readonly stromyAktivnihoSadu = computed(() => {
    const sadId = this.sadService.aktivniSadId();
    return this.stromyState().filter((strom) => strom.sadId === sadId);
  });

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

  // strom bez sadId patří do aktivního sadu; nový strom dostane další volné číslo v sadu
  async add(strom: Strom): Promise<void> {
    await this.initialize();
    const sadId = strom.sadId || (this.sadService.aktivniSadId() ?? '');
    const novy = { ...strom, sadId, cislo: strom.cislo ?? dalsiCislo(this.stromyState(), sadId) };
    this.stromyState.update((stromy) => [novy, ...stromy]);
    await this.cloud.ulozit('stromy', [novy]);
  }

  async update(strom: Strom): Promise<void> {
    await this.initialize();
    this.stromyState.update((stromy) => stromy.map((s) => (s.id === strom.id ? strom : s)));
    await this.cloud.ulozit('stromy', [strom]);
  }

  async remove(id: string): Promise<void> {
    await this.initialize();
    this.stromyState.update((stromy) => stromy.filter((strom) => strom.id !== id));
    await this.cloud.smazat('stromy', [id]);
  }

  async removeVSadu(sadId: string): Promise<void> {
    await this.initialize();
    const ids = this.stromyState()
      .filter((strom) => strom.sadId === sadId)
      .map((strom) => strom.id);
    this.stromyState.update((stromy) => stromy.filter((strom) => strom.sadId !== sadId));
    await this.cloud.smazat('stromy', ids);
  }

  // Po načtení posloucháme změny, takže co se přidá na jiném zařízení, objeví se tu samo.
  private async sledovatZmeny(): Promise<void> {
    this.odberZmen?.();
    try {
      this.odberZmen = await this.cloud.sledovat<Strom>('stromy', (polozky) =>
        this.stromyState.set(polozky.sort(odNejnovejsiho)),
      );
    } catch (error) {
      console.error('Sledování stromů se nepodařilo spustit.', error);
    }
  }

  private async load(): Promise<void> {
    // nejdřív sady, jinak nevíme, který je aktivní
    await this.sadService.initialize();
    try {
      let stromy = await this.cloud.nacist<Strom>('stromy');

      // první spuštění s Firestore - stromy z Preferences přesuneme do cloudu
      if (!stromy.length) {
        stromy = await nacistStaraData<Strom>(this.storageKey);
        if (stromy.length) {
          await this.cloud.ulozit('stromy', stromy);
          await smazatStaraData(this.storageKey);
        }
      }

      this.stromyState.set(stromy.sort(odNejnovejsiho));
      await this.prevestStareStromy();
      await this.ocislovatStromy();
    } catch (error) {
      console.error('Stromy se nepodařilo načíst.', error);
      this.stromyState.set([]);
    } finally {
      this.initializedState.set(true);
    }
  }

  // stromy z doby před čísly dostanou čísla podle pořadí, v jakém byly přidané
  private async ocislovatStromy(): Promise<void> {
    const ocislovane = ocislovat(this.stromyState());
    if (!ocislovane.length) {
      return;
    }
    const podleId = new Map(ocislovane.map((strom) => [strom.id, strom]));
    this.stromyState.update((stromy) => stromy.map((strom) => podleId.get(strom.id) ?? strom));
    await this.cloud.ulozit('stromy', ocislovane);
  }

  // staré stromy bez sadId dáme do prvního sadu (Můj sad)
  private async prevestStareStromy(): Promise<void> {
    const sadId = this.sadService.sady()[0]?.id;
    const bezSadu = this.stromyState().filter((strom) => !strom.sadId);
    if (!sadId || !bezSadu.length) {
      return;
    }
    const prevedene = bezSadu.map((strom) => ({ ...strom, sadId }));
    this.stromyState.update((stromy) => stromy.map((strom) => (strom.sadId ? strom : { ...strom, sadId })));
    await this.cloud.ulozit('stromy', prevedene);
  }
}
