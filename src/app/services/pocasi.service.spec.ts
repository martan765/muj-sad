import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import type { OpenMeteoOdpoved } from '../models/pocasi';

import { ChybaPocasi, OPEN_METEO_URL, PocasiService } from './pocasi.service';

const POLOHA = { lat: 49.22654, lng: 17.66701 };

const ODPOVED: OpenMeteoOdpoved = {
  current: {
    time: '2026-12-01T10:00',
    temperature_2m: -2.6,
    apparent_temperature: -6.8,
    weather_code: 2,
    wind_speed_10m: 9.7,
  },
  daily: {
    time: ['2026-12-01', '2026-12-02'],
    weather_code: [3, 71],
    temperature_2m_max: [-0.6, 1.4],
    temperature_2m_min: [-4.6, -7.2],
    precipitation_sum: [0, 2.34],
    precipitation_probability_max: [5, null],
    sunrise: ['2026-12-01T07:22', '2026-12-02T07:23'],
    sunset: ['2026-12-01T15:53', '2026-12-02T15:53'],
  },
};

describe('PocasiService', () => {
  let service: PocasiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(PocasiService);
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  function pozadavek(): ReturnType<HttpTestingController['expectOne']> {
    return http.expectOne((req) => req.url === OPEN_METEO_URL);
  }

  it('načte předpověď a převede ji na vlastní model', async () => {
    const vysledek = service.predpoved(POLOHA);

    const req = pozadavek();
    expect(req.request.params.get('latitude')).toBe('49.22654');
    expect(req.request.params.get('longitude')).toBe('17.66701');
    expect(req.request.params.get('timezone')).toBe('Europe/Prague');
    expect(req.request.params.get('daily')).toContain('temperature_2m_min');
    req.flush(ODPOVED);

    const predpoved = await vysledek;
    expect(predpoved.aktualni).toEqual({
      teplota: -3,
      pocitova: -7,
      vitr: 10,
      popis: 'Polojasno',
      ikona: 'partly-sunny-outline',
    });
    expect(predpoved.dny[1]).toEqual({
      datum: '2026-12-02',
      max: 1,
      min: -7,
      srazky: 2.3,
      pravdepodobnostSrazek: null,
      popis: 'Sněžení',
      ikona: 'snow-outline',
    });
    expect(predpoved.vychodSlunce).toBe('07:22');
  });

  it('podruhé (i pro sad hned vedle) vezme předpověď z cache', async () => {
    const prvni = service.predpoved(POLOHA);
    pozadavek().flush(ODPOVED);
    await prvni;

    // o ~20 m vedle - stejný klíč cache, žádný další požadavek
    await service.predpoved({ lat: 49.22661, lng: 17.66689 });
    http.expectNone(OPEN_METEO_URL);
  });

  it('bez sítě vyhodí srozumitelnou chybu a neuloží ji do cache', async () => {
    const vysledek = service.predpoved(POLOHA);
    pozadavek().error(new ProgressEvent('error'), { status: 0 });

    await expect(vysledek).rejects.toEqual(new ChybaPocasi('Jste bez připojení k internetu. Zkontrolujte síť.'));

    // další pokus jde znovu na API
    const znovu = service.predpoved(POLOHA);
    pozadavek().flush(ODPOVED);
    await expect(znovu).resolves.toBeTruthy();
  });

  it('chyba serveru uvede kód', async () => {
    const vysledek = service.predpoved(POLOHA);
    pozadavek().flush('Service Unavailable', { status: 503, statusText: 'Service Unavailable' });

    await expect(vysledek).rejects.toThrow('Služba počasí teď nefunguje (chyba 503).');
  });

  it('když server neodpoví do 10 s, skončí časovým limitem', async () => {
    vi.useFakeTimers();
    const vysledek = service.predpoved(POLOHA);
    const req = pozadavek();

    vi.advanceTimersByTime(10_001);

    await expect(vysledek).rejects.toThrow('Server s počasím neodpovídá');
    expect(req.cancelled).toBe(true);
  });
});
