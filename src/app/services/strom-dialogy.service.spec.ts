import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CapacitorBarcodeScanner } from '@capacitor/barcode-scanner';
import { ToastController, provideIonicAngular } from '@ionic/angular';
import { vi } from 'vitest';

import type { Strom } from '../models/strom';

import { SadService } from './sad.service';
import { StromDialogyService } from './strom-dialogy.service';
import { StromService } from './strom.service';

vi.mock('@capacitor/barcode-scanner', () => ({
  CapacitorBarcodeScanner: { scanBarcode: vi.fn() },
  CapacitorBarcodeScannerTypeHint: { QR_CODE: 0 },
}));

const STROM: Strom = {
  id: 'abc',
  sadId: 'sad-1',
  druh: 'Hrušeň',
  odruda: 'Konference',
  datumVysadby: '2024-03-15',
  createdAt: '2026-11-01T10:00:00.000Z',
};

describe('StromDialogyService – skenování QR', () => {
  let service: StromDialogyService;
  const toastCreate = vi.fn().mockResolvedValue({ present: () => Promise.resolve() });
  const scanBarcode = vi.mocked(CapacitorBarcodeScanner.scanBarcode);
  const nastavitAktivni = vi.fn().mockResolvedValue(undefined);
  let aktivniSadId: ReturnType<typeof signal<string | null>>;

  beforeEach(() => {
    vi.clearAllMocks();
    aktivniSadId = signal<string | null>('sad-1');
    TestBed.configureTestingModule({
      providers: [
        provideIonicAngular(),
        { provide: ToastController, useValue: { create: toastCreate } },
        { provide: StromService, useValue: { stromy: signal([STROM]), initialize: () => Promise.resolve() } },
        {
          provide: SadService,
          useValue: { aktivniSadId, aktivniSad: signal({ nazev: 'Za domem' }), nastavitAktivni },
        },
      ],
    });
    service = TestBed.inject(StromDialogyService);
  });

  function kamera(dostupna: boolean): void {
    const getUserMedia = dostupna
      ? vi.fn().mockResolvedValue({ getTracks: () => [{ stop: vi.fn() }] })
      : vi.fn().mockRejectedValue(new Error('Permission denied'));
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
  }

  it('naskenovaný štítek otevře detail stromu', async () => {
    kamera(true);
    scanBarcode.mockResolvedValue({ ScanResult: 'muj-sad:strom:abc', format: 0 });
    const detail = vi.spyOn(service, 'detail').mockResolvedValue();

    await service.skenovat();

    expect(detail).toHaveBeenCalledWith(STROM);
  });

  it('strom z jiného sadu přepne aktivní sad a otevře detail', async () => {
    kamera(true);
    aktivniSadId.set('sad-2');
    scanBarcode.mockResolvedValue({ ScanResult: 'muj-sad:strom:abc', format: 0 });
    const detail = vi.spyOn(service, 'detail').mockResolvedValue();

    await service.skenovat();

    expect(nastavitAktivni).toHaveBeenCalledWith('sad-1');
    expect(detail).toHaveBeenCalledWith(STROM);
  });

  it('strom z aktivního sadu sad nepřepíná', async () => {
    kamera(true);
    scanBarcode.mockResolvedValue({ ScanResult: 'muj-sad:strom:abc', format: 0 });
    vi.spyOn(service, 'detail').mockResolvedValue();

    await service.skenovat();

    expect(nastavitAktivni).not.toHaveBeenCalled();
  });

  it('neznámý kód ohlásí, že strom v sadu není', async () => {
    kamera(true);
    scanBarcode.mockResolvedValue({ ScanResult: 'muj-sad:strom:neexistuje', format: 0 });
    const detail = vi.spyOn(service, 'detail').mockResolvedValue();

    await service.skenovat();

    expect(detail).not.toHaveBeenCalled();
    expect(toastCreate).toHaveBeenCalledWith(expect.objectContaining({ color: 'warning' }));
  });

  it('bez kamery skener vůbec nespustí a vysvětlí proč', async () => {
    kamera(false);

    await service.skenovat();

    expect(scanBarcode).not.toHaveBeenCalled();
    expect(toastCreate).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('Kamera není dostupná') }),
    );
  });

  it('zrušení skenování proběhne potichu', async () => {
    kamera(true);
    scanBarcode.mockRejectedValue(new Error('cancelled'));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await service.skenovat();

    expect(toastCreate).not.toHaveBeenCalled();
  });
});
