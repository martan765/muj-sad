import { popisOpakovani, pridatMesice, pristiTermin, stejneOpakovani } from './opakovani';

describe('opakování úkolů', () => {
  it('přidá měsíce a konec měsíce nepřeteče do dalšího', () => {
    expect(pridatMesice('2026-01-15', 1)).toBe('2026-02-15');
    expect(pridatMesice('2026-01-31', 1)).toBe('2026-02-28');
    expect(pridatMesice('2028-01-31', 1)).toBe('2028-02-29');
    expect(pridatMesice('2026-11-30', 3)).toBe('2027-02-28');
    expect(pridatMesice('2028-02-29', 12)).toBe('2029-02-28');
  });

  it('další termín počítá od původního termínu', () => {
    expect(pristiTermin('2026-07-01', { kazdych: 14, jednotka: 'den' }, '2026-07-01')).toBe('2026-07-15');
    expect(pristiTermin('2026-03-10', { kazdych: 1, jednotka: 'rok' }, '2026-03-10')).toBe('2027-03-10');
    expect(pristiTermin('2026-05-31', { kazdych: 1, jednotka: 'mesic' }, '2026-05-31')).toBe('2026-06-30');
  });

  it('úkol odškrtnutý pozdě nenaplánuje další do minulosti', () => {
    // týdenní postřik z 1. 7. odškrtnutý až 20. 7. → další 22. 7., ne 8. 7.
    expect(pristiTermin('2026-07-01', { kazdych: 7, jednotka: 'den' }, '2026-07-20')).toBe('2026-07-22');
    // roční řez z března odškrtnutý v dubnu → zase březen, ale příští rok
    expect(pristiTermin('2026-03-10', { kazdych: 1, jednotka: 'rok' }, '2026-04-02')).toBe('2027-03-10');
  });

  it('úkol odškrtnutý předem počítá taky od svého termínu', () => {
    expect(pristiTermin('2026-07-10', { kazdych: 10, jednotka: 'den' }, '2026-07-05')).toBe('2026-07-20');
  });

  it('popíše opakování česky', () => {
    expect(popisOpakovani({ kazdych: 7, jednotka: 'den' })).toBe('Každý týden');
    expect(popisOpakovani({ kazdych: 14, jednotka: 'den' })).toBe('Každé 2 týdny');
    expect(popisOpakovani({ kazdych: 10, jednotka: 'den' })).toBe('Každých 10 dní');
    expect(popisOpakovani({ kazdych: 3, jednotka: 'den' })).toBe('Každé 3 dny');
    expect(popisOpakovani({ kazdych: 1, jednotka: 'mesic' })).toBe('Každý měsíc');
    expect(popisOpakovani({ kazdych: 6, jednotka: 'mesic' })).toBe('Každých 6 měsíců');
    expect(popisOpakovani({ kazdych: 1, jednotka: 'rok' })).toBe('Každý rok');
    expect(popisOpakovani({ kazdych: 2, jednotka: 'rok' })).toBe('Každé 2 roky');
  });

  it('porovná opakování', () => {
    expect(stejneOpakovani(undefined, undefined)).toBe(true);
    expect(stejneOpakovani({ kazdych: 7, jednotka: 'den' }, { kazdych: 7, jednotka: 'den' })).toBe(true);
    expect(stejneOpakovani({ kazdych: 7, jednotka: 'den' }, undefined)).toBe(false);
    expect(stejneOpakovani({ kazdych: 1, jednotka: 'mesic' }, { kazdych: 1, jednotka: 'rok' })).toBe(false);
  });
});
