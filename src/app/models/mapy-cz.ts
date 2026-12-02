// Odpovědi REST API Mapy.cz (https://developer.mapy.com/rest-api/) - jen pole, která používáme

export interface MapyCzPozice {
  lon: number;
  lat: number;
}

export interface MapyCzPolozka {
  // „Nad Ovčírnou 3685“, „Zlín“…
  name: string;
  // druh místa: „Adresa“, „Ulice“, „Obec“…
  label: string;
  // nadřazené místo: „Zlín, Česko“
  location: string;
  position: MapyCzPozice;
  type: string;
}

export interface MapyCzOdpoved {
  items: MapyCzPolozka[];
}
