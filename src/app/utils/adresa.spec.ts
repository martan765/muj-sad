import type { MapyCzPolozka } from '../models/mapy-cz';

import { textAdresy } from './adresa';

function polozka(name: string, location: string): MapyCzPolozka {
  return { name, location, label: 'Adresa', type: 'regional.address', position: { lon: 0, lat: 0 } };
}

describe('textAdresy', () => {
  it('spojí ulici s obcí a vynechá Česko', () => {
    expect(textAdresy(polozka('Nad Ovčírnou 3685', 'Zlín, Česko'))).toBe('Nad Ovčírnou 3685, Zlín');
  });

  it('obec se neopakuje dvakrát', () => {
    expect(textAdresy(polozka('Zlín', 'Zlín, Česko'))).toBe('Zlín');
  });

  it('místní část zůstane', () => {
    expect(textAdresy(polozka('Lešná 12', 'Lešná, Valašské Meziříčí, Česko'))).toBe(
      'Lešná 12, Lešná, Valašské Meziříčí',
    );
  });
});
