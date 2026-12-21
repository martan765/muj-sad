import { Injectable, InjectionToken, NgZone, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import type { LocalNotificationsPlugin } from '@capacitor/local-notifications';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { AlertController } from '@ionic/angular';

import type { NastaveniNotifikaci, PlanovanaNotifikace } from '../utils/notifikace';
import { VYCHOZI_NASTAVENI, jeNaseId, jePlatnyCas, naplanovat } from '../utils/notifikace';

import { SadService } from './sad.service';
import { StromService } from './strom.service';
import { UkolService } from './ukol.service';
import { ZaznamService } from './zaznam.service';

// Plugin a informace o platformě zvlášť, aby šly v testech nahradit.
export interface NotifikaceApi {
  plugin: Pick<
    LocalNotificationsPlugin,
    'schedule' | 'getPending' | 'cancel' | 'checkPermissions' | 'requestPermissions' | 'createChannel' | 'addListener'
  >;
  // notifikace fungují jen v aplikaci v telefonu, ne v prohlížeči
  nativni: boolean;
}

export const NOTIFIKACE_API = new InjectionToken<NotifikaceApi>('NotifikaceApi', {
  providedIn: 'root',
  factory: () => ({ plugin: LocalNotifications, nativni: Capacitor.isNativePlatform() }),
});

const KANAL = 'sad';
// bílá ikonka do stavového řádku (android/app/src/main/res/drawable/ic_stat_sad.xml)
const IKONA = 'ic_stat_sad';
const BARVA = '#3a7d2c';
// po změně dat chvíli počkáme, ať se při hromadných změnách (synchronizace) neplánuje desetkrát
const ZPOZDENI_MS = 1500;

const STORAGE_KEY = 'notifikace';
const NABIDNUTO_KEY = 'notifikaceNabidnuty';

// Ranní souhrn úkolů a konec ochranné lhůty jako upozornění v telefonu.
// Plánují se dopředu přímo v zařízení (bez serveru) a přepočítají se po každé změně
// úkolů nebo deníku a při každém návratu do aplikace.
@Injectable({
  providedIn: 'root',
})
export class NotifikaceService {
  private readonly api = inject(NOTIFIKACE_API);
  private readonly ukolService = inject(UkolService);
  private readonly zaznamService = inject(ZaznamService);
  private readonly sadService = inject(SadService);
  private readonly stromService = inject(StromService);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private readonly alertController = inject(AlertController);

  private readonly nastaveniState = signal<NastaveniNotifikaci>(VYCHOZI_NASTAVENI);
  // null = zatím nevíme; false = uživatel upozornění v systému zakázal
  private readonly povolenoState = signal<boolean | null>(null);
  private casovac: ReturnType<typeof setTimeout> | undefined;
  private nacteno = false;
  private planovani: Promise<void> = Promise.resolve();

  readonly nastaveni = this.nastaveniState.asReadonly();
  readonly povoleno = this.povolenoState.asReadonly();
  readonly podporovano = this.api.nativni;

  constructor() {
    // jakákoli změna úkolů, deníku, stromů nebo nastavení → nový plán
    effect(() => {
      this.nastaveniState();
      this.ukolService.ukoly();
      this.zaznamService.zaznamy();
      this.sadService.sady();
      this.stromService.stromy();
      untracked(() => this.preplanovatPozdeji());
    });
  }

  async initialize(): Promise<void> {
    await this.nacistNastaveni();
    this.nacteno = true;
    if (!this.podporovano) {
      return;
    }

    try {
      await this.api.plugin.createChannel({
        id: KANAL,
        name: 'Úkoly a sklizeň',
        description: 'Ranní souhrn úkolů a konec ochranné lhůty',
        importance: 3,
      });
      await this.api.plugin.addListener('localNotificationActionPerformed', (akce) => {
        const cesta: unknown = akce.notification.extra?.cesta;
        if (typeof cesta === 'string') {
          this.zone.run(() => void this.router.navigateByUrl(cesta));
        }
      });
      // přes noc se změní „dnes“ - po návratu do appky plán přepočítáme
      await App.addListener('resume', () => this.preplanovatPozdeji());
      await this.zjistitPovoleni();
    } catch (error) {
      console.warn('Notifikace se nepodařilo připravit.', error);
    }
    this.preplanovatPozdeji();
  }

  // Zapnutí se ptá na oprávnění. Vrací, jestli se podařilo.
  async zapnout(): Promise<boolean> {
    if (!this.podporovano) {
      return false;
    }
    let povoleno = false;
    try {
      const { display } = await this.api.plugin.requestPermissions();
      povoleno = display === 'granted';
    } catch (error) {
      console.warn('Oprávnění k notifikacím se nepodařilo získat.', error);
    }
    this.povolenoState.set(povoleno);
    if (povoleno) {
      await this.nastavit({ zapnuto: true });
    }
    return povoleno;
  }

  async vypnout(): Promise<void> {
    await this.nastavit({ zapnuto: false });
  }

  async nastavit(zmena: Partial<NastaveniNotifikaci>): Promise<void> {
    const nove = { ...this.nastaveniState(), ...zmena };
    if (!jePlatnyCas(nove.cas)) {
      nove.cas = VYCHOZI_NASTAVENI.cas;
    }
    this.nastaveniState.set(nove);
    await Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(nove) });
  }

  // Po prvním úkolu jednou nabídne ranní připomínky - jinak by o nich skoro nikdo nevěděl.
  async nabidnout(): Promise<void> {
    if (!this.podporovano || this.nastaveniState().zapnuto) {
      return;
    }
    const { value } = await Preferences.get({ key: NABIDNUTO_KEY });
    if (value) {
      return;
    }
    await Preferences.set({ key: NABIDNUTO_KEY, value: '1' });

    const alert = await this.alertController.create({
      header: 'Připomínat úkoly?',
      message: `Každé ráno v ${this.nastaveniState().cas} vám přijde upozornění, co je v sadu na řadě. Změnit to jde kdykoli v O aplikaci.`,
      buttons: [
        { text: 'Ne, díky', role: 'cancel' },
        { text: 'Připomínat', role: 'confirm' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role === 'confirm') {
      await this.zapnout();
    }
  }

  // jednoduché čekání na naplánování - hodí se v testech
  hotovo(): Promise<void> {
    return this.planovani;
  }

  private preplanovatPozdeji(): void {
    if (!this.nacteno || !this.podporovano) {
      return;
    }
    clearTimeout(this.casovac);
    this.casovac = setTimeout(() => {
      // další plánování až po dokončení předchozího, ať se nepřekrývají
      this.planovani = this.planovani.then(() => this.preplanovat());
    }, ZPOZDENI_MS);
  }

  private async preplanovat(): Promise<void> {
    try {
      const nastaveni = this.nastaveniState();
      const plan: PlanovanaNotifikace[] = [];
      if (nastaveni.zapnuto) {
        await Promise.all([
          this.ukolService.initialize(),
          this.zaznamService.initialize(),
          this.stromService.initialize(),
        ]);
        plan.push(
          ...naplanovat(
            {
              ukoly: this.ukolService.ukoly(),
              zaznamy: this.zaznamService.zaznamy(),
              sady: this.sadService.sady(),
              stromy: this.stromService.stromy(),
            },
            nastaveni,
            new Date(),
          ),
        );
      }

      // staré naše notifikace pryč (cizí - kdyby nějaké byly - necháme být)
      const { notifications } = await this.api.plugin.getPending();
      const stare = notifications.filter((n) => jeNaseId(n.id));
      if (stare.length) {
        await this.api.plugin.cancel({ notifications: stare.map((n) => ({ id: n.id })) });
      }
      // bez oprávnění by schedule() otevřel systémový dotaz - ptáme se jen při zapnutí
      if (!plan.length || !(await this.zjistitPovoleni())) {
        return;
      }

      await this.api.plugin.schedule({
        notifications: plan.map((n) => ({
          id: n.id,
          title: n.title,
          body: n.body,
          largeBody: n.body,
          channelId: KANAL,
          smallIcon: IKONA,
          iconColor: BARVA,
          // ranní souhrn přesný čas nepotřebuje a přesné alarmy by chtěly zvláštní povolení
          isExactNotification: false,
          schedule: { at: n.at, allowWhileIdle: true },
          extra: { cesta: n.druh === 'ukoly' ? '/tabs/ukoly' : '/tabs/prehled' },
        })),
      });
    } catch (error) {
      console.warn('Notifikace se nepodařilo naplánovat.', error);
    }
  }

  private async zjistitPovoleni(): Promise<boolean> {
    try {
      const { display } = await this.api.plugin.checkPermissions();
      const povoleno = display === 'granted';
      this.povolenoState.set(povoleno);
      return povoleno;
    } catch {
      return false;
    }
  }

  private async nacistNastaveni(): Promise<void> {
    try {
      const { value } = await Preferences.get({ key: STORAGE_KEY });
      const ulozene: unknown = value ? JSON.parse(value) : null;
      if (ulozene && typeof ulozene === 'object') {
        const z = ulozene as Partial<NastaveniNotifikaci>;
        this.nastaveniState.set({
          zapnuto: z.zapnuto === true,
          cas: jePlatnyCas(z.cas) ? z.cas : VYCHOZI_NASTAVENI.cas,
          lhuty: z.lhuty !== false,
        });
      }
    } catch (error) {
      console.warn('Nastavení notifikací se nepodařilo načíst.', error);
    }
  }
}
