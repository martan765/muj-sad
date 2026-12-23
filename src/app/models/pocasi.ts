// odpověď Open-Meteo /v1/forecast - jen pole, která si říkáme
export interface OpenMeteoOdpoved {
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    precipitation_probability_max: (number | null)[];
    sunrise: string[];
    sunset: string[];
    // výpar (referenční evapotranspirace) v mm
    et0_fao_evapotranspiration?: (number | null)[];
  };
  // po hodinách - kvůli strupovitosti (jak dlouho byly listy mokré)
  hourly?: {
    time: string[];
    temperature_2m: (number | null)[];
    relative_humidity_2m: (number | null)[];
    precipitation: (number | null)[];
  };
}

// vlastní model, se kterým pracuje aplikace
export interface Pocasi {
  popis: string;
  ikona: string;
}

export interface AktualniPocasi extends Pocasi {
  teplota: number;
  pocitova: number;
  // km/h
  vitr: number;
}

export interface DenPredpovedi extends Pocasi {
  // YYYY-MM-DD
  datum: string;
  max: number;
  min: number;
  // mm
  srazky: number;
  // %, může chybět
  pravdepodobnostSrazek: number | null;
}

// den, který už proběhl - kolik napršelo a kolik se odpařilo
export interface DenMinuly {
  datum: string;
  // mm
  srazky: number;
  // mm, může chybět
  vypar: number | null;
}

export interface HodinaPocasi {
  // YYYY-MM-DDTHH:MM
  cas: string;
  teplota: number;
  // %
  vlhkost: number;
  // mm
  srazky: number;
}

export interface Predpoved {
  // YYYY-MM-DD podle času v místě sadu
  dnes: string;
  aktualni: AktualniPocasi;
  // od dneška dál
  dny: DenPredpovedi[];
  // posledních 7 dní před dneškem
  minule: DenMinuly[];
  // 3 dny zpátky a 3 dopředu, po hodinách
  hodiny: HodinaPocasi[];
  // HH:MM dnešního dne
  vychodSlunce: string;
  zapadSlunce: string;
}
