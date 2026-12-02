// odpověď Open-Meteo /v1/forecast – jen pole, která si říkáme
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

export interface Predpoved {
  aktualni: AktualniPocasi;
  dny: DenPredpovedi[];
  // HH:MM dnešního dne
  vychodSlunce: string;
  zapadSlunce: string;
}
