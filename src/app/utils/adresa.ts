import type { MapyCzPolozka } from '../models/mapy-cz';

// „Nad Ovčírnou 3685“ + „Zlín, Česko“ → „Nad Ovčírnou 3685, Zlín“
// u obce samotné („Zlín“ + „Česko“) zůstane jen „Zlín“
export function textAdresy(polozka: MapyCzPolozka): string {
  const misto = polozka.location
    .split(',')
    .map((cast) => cast.trim())
    .filter((cast) => cast && cast !== 'Česko' && cast !== polozka.name);
  return [polozka.name, ...misto].join(', ');
}
