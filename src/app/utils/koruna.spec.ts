import { prumerKoruny, stariVLetech } from './koruna';

describe('koruna stromu na mapě', () => {
  const DNES = '2026-12-23';

  it('roste se stářím až do velikosti dospělého stromu', () => {
    const mlady = prumerKoruny({ druh: 'Jabloň', datumVysadby: '2026-04-01' }, DNES);
    const petilety = prumerKoruny({ druh: 'Jabloň', datumVysadby: '2021-12-23' }, DNES);
    const stary = prumerKoruny({ druh: 'Jabloň', datumVysadby: '1990-04-01' }, DNES);

    expect(mlady).toBeGreaterThanOrEqual(1.6);
    expect(mlady).toBeLessThan(2.1);
    expect(petilety).toBeCloseTo(3.85, 1);
    expect(stary).toBe(5);
  });

  it('dospělý ořešák je větší než broskvoň', () => {
    const ted = { datumVysadby: '1990-01-01' };
    expect(prumerKoruny({ ...ted, druh: 'Ořešák' }, DNES)).toBe(8);
    expect(prumerKoruny({ ...ted, druh: 'Broskvoň' }, DNES)).toBe(4);
  });

  it('strom vysazený do budoucna nebo s nesmyslným datem bere jako čerstvě vysazený', () => {
    expect(stariVLetech('2027-04-01', DNES)).toBe(0);
    expect(stariVLetech('', DNES)).toBe(0);
    expect(prumerKoruny({ druh: 'Jabloň', datumVysadby: '' }, DNES)).toBe(1.6);
  });
});
