import { idStromuZQr, qrObsahStromu } from './qr';

describe('qr', () => {
  it('ID projde tam a zpátky', () => {
    expect(idStromuZQr(qrObsahStromu('abc-123'))).toBe('abc-123');
  });

  it('přijme i holé ID a ořízne mezery', () => {
    expect(idStromuZQr('  abc-123 ')).toBe('abc-123');
  });

  it('prázdný obsah vrátí null', () => {
    expect(idStromuZQr('')).toBeNull();
    expect(idStromuZQr('muj-sad:strom:')).toBeNull();
  });
});
