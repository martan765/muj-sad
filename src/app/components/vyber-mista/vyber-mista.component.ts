import type { AfterViewInit, ElementRef, OnDestroy } from '@angular/core';
import { Component, ViewEncapsulation, inject, signal, viewChild } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmark, close } from 'ionicons/icons';
import * as L from 'leaflet';

import type { Poloha } from '../../models/sad';
import type { PodkladMapy } from '../../services/mapy-cz.service';
import { LOGO_MAPY_CZ, MapyCzService } from '../../services/mapy-cz.service';

// bez polohy začneme na celé republice
const STRED_CR: Poloha = { lat: 49.8, lng: 15.5 };

// Výběr místa sadu na mapě Mapy.cz: klepnutím nebo posunem špendlíku.
// Vrací polohu přes modalController.dismiss(poloha, 'confirm').
@Component({
  selector: 'app-vyber-mista',
  templateUrl: 'vyber-mista.component.html',
  styleUrls: ['vyber-mista.component.scss'],
  encapsulation: ViewEncapsulation.None,
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonFooter,
    IonHeader,
    IonIcon,
    IonLabel,
    IonSegment,
    IonSegmentButton,
    IonTitle,
    IonToolbar,
  ],
})
export class VyberMistaComponent implements AfterViewInit, OnDestroy {
  private readonly modalController = inject(ModalController);
  private readonly mapyCz = inject(MapyCzService);
  private readonly mapaEl = viewChild.required<ElementRef<HTMLDivElement>>('mapa');

  // předává se přes componentProps
  poloha?: Poloha | null;

  readonly vybrano = signal<Poloha | null>(null);
  readonly podklad = signal<PodkladMapy>('basic');

  private mapa?: L.Map;
  private vrstva?: L.TileLayer;
  private spendlik?: L.Marker;
  private resizeObserver?: ResizeObserver;

  constructor() {
    addIcons({ checkmark, close });
  }

  ngAfterViewInit(): void {
    const start = this.poloha ?? STRED_CR;
    this.mapa = L.map(this.mapaEl().nativeElement, { attributionControl: true }).setView(
      [start.lat, start.lng],
      this.poloha ? 17 : 7,
    );
    this.mapa.attributionControl.setPrefix(false);
    this.nastavitPodklad(this.podklad());
    this.pridatLogo();
    if (this.poloha) {
      this.oznacit(this.poloha);
    }
    this.mapa.on('click', (e: L.LeafletMouseEvent) => this.oznacit({ lat: e.latlng.lat, lng: e.latlng.lng }));

    // modal se otevírá animací, Leaflet musí po ní přepočítat velikost
    this.resizeObserver = new ResizeObserver(() => this.mapa?.invalidateSize());
    this.resizeObserver.observe(this.mapaEl().nativeElement);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.mapa?.remove();
  }

  onPodklad(event: CustomEvent<{ value?: string | number }>): void {
    const podklad = event.detail.value === 'aerial' ? 'aerial' : 'basic';
    this.podklad.set(podklad);
    this.nastavitPodklad(podklad);
  }

  zrusit(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }

  pouzit(): Promise<boolean> | void {
    const poloha = this.vybrano();
    if (poloha) {
      return this.modalController.dismiss(poloha, 'confirm');
    }
  }

  private nastavitPodklad(podklad: PodkladMapy): void {
    if (!this.mapa) {
      return;
    }
    this.vrstva?.remove();
    this.vrstva = L.tileLayer(this.mapyCz.dlazdice(podklad), {
      minZoom: 0,
      maxZoom: 19,
      attribution:
        '<a href="https://api.mapy.cz/copyright" target="_blank" rel="noopener">&copy; Seznam.cz a.s. a další</a>',
    }).addTo(this.mapa);
  }

  private pridatLogo(): void {
    const Logo = L.Control.extend({
      onAdd: () => {
        const odkaz = L.DomUtil.create('a');
        odkaz.href = 'https://mapy.cz/';
        odkaz.target = '_blank';
        odkaz.rel = 'noopener';
        odkaz.innerHTML = `<img src="${LOGO_MAPY_CZ}" alt="Mapy.cz" width="100">`;
        return odkaz;
      },
    });
    new Logo({ position: 'bottomleft' }).addTo(this.mapa!);
  }

  // špendlík jako obyčejný HTML prvek - výchozí obrázky Leafletu se v buildu ztrácí
  private oznacit(poloha: Poloha): void {
    const presna = { lat: zaokrouhlit(poloha.lat), lng: zaokrouhlit(poloha.lng) };
    this.vybrano.set(presna);
    if (this.spendlik) {
      this.spendlik.setLatLng([presna.lat, presna.lng]);
      return;
    }
    const ikona = L.divIcon({ className: 'spendlik', html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 28] });
    this.spendlik = L.marker([presna.lat, presna.lng], { icon: ikona, draggable: true, keyboard: false }).addTo(
      this.mapa!,
    );
    this.spendlik.on('dragend', () => {
      const { lat, lng } = this.spendlik!.getLatLng();
      this.vybrano.set({ lat: zaokrouhlit(lat), lng: zaokrouhlit(lng) });
    });
  }
}

// na 5 desetinných míst jako GPS (poloha.service.ts)
function zaokrouhlit(stupne: number): number {
  return Math.round(stupne * 100000) / 100000;
}
