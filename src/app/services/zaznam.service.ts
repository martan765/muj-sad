import { Injectable, computed, inject, signal } from '@angular/core';

import type { Zaznam } from '../models/zaznam';
import { odNejnovejsiho } from '../utils/stara-data';
import { seraditZaznamy } from '../utils/zaznamy';

import { CloudDataService } from './cloud-data.service';
import { SadService } from './sad.service';

// Deník: sklizně, postřiky a další zásahy. Stejný princip jako UkolService.
@Injectable({
  providedIn: 'root',
})
export class ZaznamService {
  private readonly sadService = inject(SadService);
  private readonly cloud = inject(CloudDataService);
  private readonly zaznamyState = signal<Zaznam[]>([]);
  private readonly initializedState = signal(false);
  private initializationPromise: Promise<void> | null = null;
  private odberZmen: (() => void) | null = null;

  readonly zaznamy = this.zaznamyState.asReadonly();
  readonly initialized = this.initializedState.asReadonly();

  // záznamy vybraného sadu, nejnovější nahoře
  readonly zaznamyAktivnihoSadu = computed(() => {
    const sadId = this.sadService.aktivniSadId();
    return seraditZaznamy(this.zaznamyState().filter((zaznam) => zaznam.sadId === sadId));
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

  // záznam bez sadId patří do aktivního sadu
  async add(zaznam: Zaznam): Promise<Zaznam> {
    await this.initialize();
    const novy = zaznam.sadId ? zaznam : { ...zaznam, sadId: this.sadService.aktivniSadId() ?? '' };
    this.zaznamyState.update((zaznamy) => [novy, ...zaznamy.filter((z) => z.id !== novy.id)]);
    await this.cloud.ulozit('zaznamy', [novy]);
    return novy;
  }

  async update(zaznam: Zaznam): Promise<void> {
    await this.initialize();
    this.zaznamyState.update((zaznamy) => zaznamy.map((z) => (z.id === zaznam.id ? zaznam : z)));
    await this.cloud.ulozit('zaznamy', [zaznam]);
  }

  async remove(id: string): Promise<void> {
    await this.initialize();
    this.zaznamyState.update((zaznamy) => zaznamy.filter((zaznam) => zaznam.id !== id));
    await this.cloud.smazat('zaznamy', [id]);
  }

  // úkol vrácený mezi nehotové - jeho záznam už neplatí
  async removeUkolu(ukolId: string): Promise<void> {
    await this.removeKde((zaznam) => zaznam.ukolId === ukolId);
  }

  // při mazání stromu - vrací smazané záznamy, aby šly vrátit
  removeStromu(stromId: string): Promise<Zaznam[]> {
    return this.removeKde((zaznam) => zaznam.stromId === stromId);
  }

  async removeSadu(sadId: string): Promise<void> {
    await this.removeKde((zaznam) => zaznam.sadId === sadId);
  }

  // vrátí dřív smazané záznamy (tlačítko Vrátit)
  async obnovit(zaznamy: Zaznam[]): Promise<void> {
    if (!zaznamy.length) {
      return;
    }
    await this.initialize();
    const ids = new Set(zaznamy.map((zaznam) => zaznam.id));
    this.zaznamyState.update((stavajici) => [...zaznamy, ...stavajici.filter((zaznam) => !ids.has(zaznam.id))]);
    await this.cloud.ulozit('zaznamy', zaznamy);
  }

  private async removeKde(podminka: (zaznam: Zaznam) => boolean): Promise<Zaznam[]> {
    await this.initialize();
    const smazane = this.zaznamyState().filter(podminka);
    if (smazane.length) {
      this.zaznamyState.update((zaznamy) => zaznamy.filter((zaznam) => !podminka(zaznam)));
      await this.cloud.smazat(
        'zaznamy',
        smazane.map((zaznam) => zaznam.id),
      );
    }
    return smazane;
  }

  // Po načtení posloucháme změny, takže co se zapíše na jiném zařízení, objeví se tu samo.
  private async sledovatZmeny(): Promise<void> {
    this.odberZmen?.();
    try {
      this.odberZmen = await this.cloud.sledovat<Zaznam>('zaznamy', (polozky) =>
        this.zaznamyState.set(polozky.sort(odNejnovejsiho)),
      );
    } catch (error) {
      console.error('Sledování deníku se nepodařilo spustit.', error);
    }
  }

  private async load(): Promise<void> {
    await this.sadService.initialize();
    try {
      const zaznamy = await this.cloud.nacist<Zaznam>('zaznamy');
      this.zaznamyState.set(zaznamy.sort(odNejnovejsiho));
    } catch (error) {
      console.error('Deník se nepodařilo načíst.', error);
      this.zaznamyState.set([]);
    } finally {
      this.initializedState.set(true);
    }
  }
}
