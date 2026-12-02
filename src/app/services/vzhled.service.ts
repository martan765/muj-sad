import { Injectable, computed, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

export type RezimVzhledu = 'svetly' | 'tmavy' | 'system';

export const REZIMY_VZHLEDU: { hodnota: RezimVzhledu; nazev: string }[] = [
  { hodnota: 'svetly', nazev: 'Světlý' },
  { hodnota: 'tmavy', nazev: 'Tmavý' },
  { hodnota: 'system', nazev: 'Systém' },
];

// Ionic tmavou paletu zapíná touhle třídou na <html> (dark.class.css)
const TRIDA_TMAVY = 'ion-palette-dark';

@Injectable({
  providedIn: 'root',
})
export class VzhledService {
  // nastavení zařízení, do cloudu nepatří
  private readonly storageKey = 'vzhled';
  private readonly media = window.matchMedia?.('(prefers-color-scheme: dark)');
  private readonly rezimState = signal<RezimVzhledu>('system');
  private readonly systemTmavyState = signal(this.media?.matches ?? false);

  readonly rezim = this.rezimState.asReadonly();
  readonly tmavy = computed(() =>
    this.rezimState() === 'system' ? this.systemTmavyState() : this.rezimState() === 'tmavy',
  );

  async initialize(): Promise<void> {
    // přepnutí v systému se projeví hned, pokud je zvolený režim Systém
    this.media?.addEventListener?.('change', (e) => {
      this.systemTmavyState.set(e.matches);
      this.pouzit();
    });

    const { value } = await Preferences.get({ key: this.storageKey });
    if (value === 'svetly' || value === 'tmavy' || value === 'system') {
      this.rezimState.set(value);
    }
    this.pouzit();
  }

  async nastavit(rezim: RezimVzhledu): Promise<void> {
    this.rezimState.set(rezim);
    this.pouzit();
    await Preferences.set({ key: this.storageKey, value: rezim });
  }

  private pouzit(): void {
    document.documentElement.classList.toggle(TRIDA_TMAVY, this.tmavy());
  }
}
