import type { Sad } from '../models/sad';
import type { Strom } from '../models/strom';
import type { Ukol } from '../models/ukol';
import type { Zaznam } from '../models/zaznam';

import type { NastaveniNotifikaci } from './notifikace';
import { DNI_DOPREDU, casDne, idNotifikace, jeNaseId, jePlatnyCas, naplanovat } from './notifikace';

const SAD: Sad = { id: 'sad', nazev: 'Za domem', sirka: 40, vyska: 30, createdAt: '' };
const CHATA: Sad = { id: 'chata', nazev: 'U chaty', sirka: 40, vyska: 30, createdAt: '' };
const ZAPNUTO: NastaveniNotifikaci = { zapnuto: true, cas: '07:00', lhuty: true };
// pondělí 6. 7. 2026, 6:00 ráno - souhrn v 7:00 je ještě před námi
const TED = new Date(2026, 6, 6, 6, 0);

function ukol(id: string, termin: string, data: Partial<Ukol> = {}): Ukol {
  return { id, sadId: 'sad', typ: 'Řez', nazev: `Úkol ${id}`, termin, hotovo: false, createdAt: '', ...data };
}

function postrik(id: string, datum: string, ochrannaLhuta: number, data: Partial<Zaznam> = {}): Zaznam {
  return { id, sadId: 'sad', typ: 'Postřik', datum, ochrannaLhuta, createdAt: '', ...data };
}

function plan(
  data: Partial<{ ukoly: Ukol[]; zaznamy: Zaznam[]; sady: Sad[]; stromy: Strom[] }>,
  nastaveni = ZAPNUTO,
  ted = TED,
) {
  return naplanovat({ ukoly: [], zaznamy: [], sady: [SAD], stromy: [], ...data }, nastaveni, ted);
}

describe('plánování notifikací', () => {
  it('vypnuté nic neplánují', () => {
    expect(plan({ ukoly: [ukol('a', '2026-07-06')] }, { ...ZAPNUTO, zapnuto: false })).toEqual([]);
  });

  it('ráno v nastavený čas shrne úkoly toho dne', () => {
    const [n] = plan({
      ukoly: [ukol('a', '2026-07-06', { nazev: 'Postřik' }), ukol('b', '2026-07-06', { nazev: 'Řez' })],
    });

    expect(n.at).toEqual(new Date(2026, 6, 6, 7, 0));
    expect(n.title).toBe('Dnes v sadu: 2 úkoly');
    expect(n.body).toBe('Postřik, Řez');
    expect(n.id).toBe(idNotifikace('2026-07-06', 'ukoly'));
  });

  it('den bez úkolů vynechá a naplánuje i dny dopředu', () => {
    const notifikace = plan({ ukoly: [ukol('a', '2026-07-08'), ukol('mimo', '2026-07-20')] });

    expect(notifikace.map((n) => n.at.getDate())).toEqual([8, 9]);
    // 9. 7. = den po termínu
    expect(notifikace[1].title).toBe('Nestihnuto: 1 úkol');
  });

  it('dnešní souhrn po jeho čase už neplánuje', () => {
    const poSedme = new Date(2026, 6, 6, 7, 30);
    const notifikace = plan({ ukoly: [ukol('a', '2026-07-06'), ukol('b', '2026-07-07')] }, ZAPNUTO, poSedme);

    // 7. 7. dnešní úkol b, 8. 7. ráno po jeho termínu
    expect(notifikace.map((n) => n.at.getDate())).toEqual([7, 8]);
    expect(notifikace[0].body).toBe('Úkol b · po termínu: 1');
  });

  it('ke dnešním úkolům přidá počet po termínu, ale kvůli starému úkolu samotnému neruší každý den', () => {
    const notifikace = plan({ ukoly: [ukol('stary', '2026-06-20'), ukol('dnes', '2026-07-07', { nazev: 'Sklizeň' })] });

    // 6. 7. nic nového, 7. 7. sklizeň, 8. 7. sklizeň nestihnutá
    expect(notifikace.map((n) => n.at.getDate())).toEqual([7, 8]);
    expect(notifikace[0].body).toBe('Sklizeň · po termínu: 1');
    expect(notifikace[1]).toMatchObject({ title: 'Nestihnuto: 1 úkol', body: 'Sklizeň · po termínu: 2' });
  });

  it('hotové úkoly nepočítá', () => {
    expect(plan({ ukoly: [ukol('a', '2026-07-06', { hotovo: true })] })).toEqual([]);
  });

  it('u víc než tří úkolů zbytek jen spočítá', () => {
    const ukoly = ['A', 'B', 'C', 'D', 'E'].map((n) => ukol(n, '2026-07-06', { nazev: n }));

    expect(plan({ ukoly })[0].body).toBe('A, B, C a další (2)');
    expect(plan({ ukoly })[0].title).toBe('Dnes v sadu: 5 úkolů');
  });

  it('u úkolů z víc sadů připíše, ve kterém sadu', () => {
    const [n] = plan({
      sady: [SAD, CHATA],
      ukoly: [ukol('a', '2026-07-06', { nazev: 'Řez' }), ukol('b', '2026-07-06', { nazev: 'Postřik', sadId: 'chata' })],
    });

    expect(n.body).toBe('Řez (Za domem), Postřik (U chaty)');
  });

  it('nic neplánuje dál než týden dopředu', () => {
    expect(plan({ ukoly: [ukol('a', `2026-07-${6 + DNI_DOPREDU}`)] })).toEqual([]);
  });

  it('ráno v den konce ochranné lhůty připomene, že se smí sklízet', () => {
    const notifikace = plan({ zaznamy: [postrik('p', '2026-07-01', 7, { pripravek: 'Kuprikol' })] });

    expect(notifikace).toHaveLength(1);
    expect(notifikace[0]).toMatchObject({
      druh: 'lhuta',
      title: 'Od dneška můžete sklízet',
      body: 'Skončila ochranná lhůta po postřiku: Kuprikol (celý sad)',
      at: new Date(2026, 6, 8, 7, 0),
    });
  });

  it('lhůtu končící dnes ještě stihne, když ranní čas nenastal', () => {
    expect(plan({ zaznamy: [postrik('p', '2026-07-01', 5)] }).map((n) => n.at.getDate())).toEqual([6]);
  });

  it('lhůty jdou vypnout zvlášť', () => {
    expect(plan({ zaznamy: [postrik('p', '2026-07-01', 7)] }, { ...ZAPNUTO, lhuty: false })).toEqual([]);
  });

  it('víc postřiků se stejným koncem lhůty spojí do jedné notifikace a pojmenuje strom', () => {
    const strom: Strom = {
      id: 's',
      sadId: 'sad',
      druh: 'Jabloň',
      odruda: 'Idared',
      datumVysadby: '2020-01-01',
      cislo: 4,
      createdAt: '',
    };
    const notifikace = plan({
      stromy: [strom],
      zaznamy: [postrik('a', '2026-07-01', 7, { pripravek: 'Delan' }), postrik('b', '2026-07-04', 4, { stromId: 's' })],
    });

    expect(notifikace).toHaveLength(1);
    expect(notifikace[0].body).toBe('Skončila ochranná lhůta po postřiku: Delan (celý sad), Jabloň Idared č. 4');
  });

  it('id jsou stálá podle dne a druhu a poznáme podle nich svoje', () => {
    expect(idNotifikace('2026-12-21', 'ukoly')).toBe(202612211);
    expect(idNotifikace('2026-12-21', 'lhuta')).toBe(202612212);
    expect(idNotifikace('2026-12-21', 'ukoly')).toBeLessThan(2 ** 31);
    expect(jeNaseId(202612211)).toBe(true);
    expect(jeNaseId(5)).toBe(false);
  });

  it('čas', () => {
    expect(casDne('2026-07-06', '18:45')).toEqual(new Date(2026, 6, 6, 18, 45));
    expect(jePlatnyCas('07:00')).toBe(true);
    expect(jePlatnyCas('7:00')).toBe(false);
    expect(jePlatnyCas('24:00')).toBe(false);
    expect(jePlatnyCas(null)).toBe(false);
  });
});
