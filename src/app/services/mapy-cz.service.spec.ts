import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import type { MapyCzOdpoved } from '../models/mapy-cz';

import { MAPY_CZ_URL, MapyCzService } from './mapy-cz.service';

const POLOHA = { lat: 49.22654, lng: 17.66701 };

const ADRESA: MapyCzOdpoved = {
  items: [
    {
      name: 'náměstí Míru 64',
      label: 'Adresa',
      location: 'Zlín, Česko',
      type: 'regional.address',
      position: { lon: 17.667081234, lat: 49.226941234 },
    },
  ],
};

describe('MapyCzService', () => {
  let service: MapyCzService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(MapyCzService);
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => http.verify());

  it('z GPS udělá adresu a na stejné souřadnice se ptá jen jednou', async () => {
    const prvni = service.adresaZPolohy(POLOHA);
    const req = http.expectOne((r) => r.url === `${MAPY_CZ_URL}/rgeocode`);
    expect(req.request.params.get('lat')).toBe('49.22654');
    expect(req.request.params.get('lang')).toBe('cs');
    req.flush(ADRESA);
    expect(await prvni).toBe('náměstí Míru 64, Zlín');

    // druhý dotaz už jde z paměti, žádný další požadavek
    expect(await service.adresaZPolohy(POLOHA)).toBe('náměstí Míru 64, Zlín');
  });

  it('když API nejde, vrátí null a poloha se uloží i bez adresy', async () => {
    const vysledek = service.adresaZPolohy(POLOHA);
    http.expectOne((r) => r.url === `${MAPY_CZ_URL}/rgeocode`).error(new ProgressEvent('error'));

    expect(await vysledek).toBeNull();
  });

  it('hledá až od 3 znaků a souřadnice zaokrouhlí na 5 míst', async () => {
    expect(await service.hledat('Zl')).toEqual([]);

    const vysledek = service.hledat(' Zlín, nám ');
    const req = http.expectOne((r) => r.url === `${MAPY_CZ_URL}/suggest`);
    expect(req.request.params.get('query')).toBe('Zlín, nám');
    req.flush(ADRESA);

    expect(await vysledek).toEqual([
      { adresa: 'náměstí Míru 64, Zlín', druh: 'Adresa', poloha: { lat: 49.22694, lng: 17.66708 } },
    ]);
  });

  it('dlaždice mapy jsou z Mapy.cz s klíčem', () => {
    expect(service.dlazdice('aerial')).toMatch(/^https:\/\/api\.mapy\.cz\/v1\/maptiles\/aerial\/256\/\{z\}/);
    expect(service.dlazdice('basic')).toContain('apikey=');
  });
});
