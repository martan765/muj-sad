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
  // jakmile tu někdy sad byl, prázdný cloud už znamená „uživatel všechno smazal“, ne nový uživatel
  private readonly zalozenoKey = 'sadZalozen';
  private readonly sadyState = signal<Sad[]>([]);
  private readonly aktivniIdState = signal<string | null>(null);
  private readonly initializedState = signal(false);
  private initializationPromise: Promise<void> | null = null;
  private odberZmen: (() => void) | null = null;

  readonly sady = this.sadyState.asReadonly();
  readonly initialized = this.initializedState.asReadonly();

  // když uložené id neexistuje, vezme se první sad
  readonly aktivniSad = computed<Sad | null>(() => {
    const sady = this.sadyState();
    return sady.find((sad) => sad.id === this.aktivniIdState()) ?? sady[0] ?? null;
  });

  readonly aktivniSadId = computed(() => this.aktivniSad()?.id ?? null);

  // načteno a opravdu žádný sad (uživatel všechny smazal)
  readonly bezSadu = computed(() => this.initializedState() && this.sadyState().length === 0);
  // načteno a aspoň jeden sad je - teprve pak má smysl ukazovat mapu, tlačítka přidání apod.
  readonly maSad = computed(() => this.initializedState() && this.sadyState().length > 0);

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

  // smazat jde i poslední sad, stromy a úkoly maže volající
  async remove(id: string): Promise<boolean> {
    await this.initialize();
    const sady = this.sadyState();
    if (!sady.some((sad) => sad.id === id)) {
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
        return mazany.poloha
          ? { ...bezPropojeni, poloha: mazany.poloha, ...(mazany.adresa && { adresa: mazany.adresa }) }
          : bezPropojeni;
      });
    this.sadyState.set(zbyle);
    // sady, které o propojení přišly, musí do cloudu taky, jinak by se poloha po restartu ztratila
    // (map nahoře vrací nezměněné sady jako tentýž objekt, takže změněné v původním poli nejsou)
    await this.cloud.ulozit(
      'sady',
      zbyle.filter((sad) => !sady.includes(sad)),
    );
    await this.cloud.smazat('sady', [id]);

    if (zbyle.length === 0) {
      this.aktivniIdState.set(null);
      await Preferences.remove({ key: this.aktivniKey });
    } else if (this.aktivniIdState() === id) {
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

  // Po načtení posloucháme změny, takže co se přidá na jiném zařízení, objeví se tu samo.
  private async sledovatZmeny(): Promise<void> {
    this.odberZmen?.();
    try {
      this.odberZmen = await this.cloud.sledovat<Sad>('sady', (polozky) =>
        this.sadyState.set(polozky.sort(odNejstarsiho)),
      );
    } catch (error) {
      console.error('Sledování sadů se nepodařilo spustit.', error);
    }
  }

  // Prázdný cloud může znamenat tři věci: appka běžela dřív jen s Preferences (sady převezmeme),
  // uživatel všechny sady smazal (necháme prázdné), nebo je úplně nový (založíme Můj sad).
  private async load(): Promise<void> {
    try {
      const [sady, { value: aktivniId }, { value: zalozeno }] = await Promise.all([
        this.cloud.nacist<Sad>('sady'),
        Preferences.get({ key: this.aktivniKey }),
        Preferences.get({ key: this.zalozenoKey }),
      ]);
      this.aktivniIdState.set(aktivniId);

      if (sady.length) {
        this.sadyState.set(sady.sort(odNejstarsiho));
        if (!zalozeno) {
          await this.oznacitZalozeno();
        }
        return;
      }

      const stare = await nacistStaraData<Sad>(this.storageKey);
      if (stare.length) {
        this.sadyState.set(stare);
        await this.cloud.ulozit('sady', stare);
        await smazatStaraData(this.storageKey);
        await this.oznacitZalozeno();
      } else if (!zalozeno) {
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

  // první spuštění - založí Můj sad 40 × 30 m
  private async zalozitVychoziSad(): Promise<void> {
    const sad = this.novySad();
    this.sadyState.set([sad]);
    this.aktivniIdState.set(sad.id);
    await Promise.all([
      this.cloud.ulozit('sady', [sad]),
      Preferences.set({ key: this.aktivniKey, value: sad.id }),
      this.oznacitZalozeno(),
    ]);
  }

  private oznacitZalozeno(): Promise<void> {
    return Preferences.set({ key: this.zalozenoKey, value: '1' });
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
