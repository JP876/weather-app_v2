export type TCity = {
  admin_name: string;
  capital: "primary" | "admin" | "minor" | "";
  city: string;
  city_ascii: string;
  country: string;
  id: number | string;
  iso2: string;
  iso3: string;
  lat: number | string;
  lng: number | string;
  population: number | string;
  timezone?: string;
};

export type TAlert = {
  description: string;
  end: number;
  event: string;
  sender_name: string;
  start: number;
  tags: string[];
};

export type TWeather = {
  description: string;
  icon: string;
  id: number;
  main: string;
};

export type TFeelsLike = {
  day: number;
  night: number;
  eve: number;
  morn: number;
};

export type TTemp = {
  day: number;
  eve: number;
  max: number;
  min: number;
  morn: number;
  night: number;
};

export type TCurrentWeather = {
  clouds: number;
  dew_point: number;
  dt: number;
  feels_like: number;
  humidity: number;
  pressure: number;
  sunrise: number;
  sunset: number;
  temp: number;
  uvi: number;
  visibility: number;
  weather: TWeather[];
  wind_deg: number;
  wind_speed: number;
};

export type TDailyWeather = {
  dew_point: number;
  dt: number;
  feels_like: TFeelsLike;
  humidity: number;
  moon_phase: number;
  moonrise: number;
  moonset: number;
  pop: number;
  pressure: number;
  rain: number;
  summary: string;
  sunrise: number;
  sunset: number;
  temp: TTemp;
  uvi: number;
  weather: TWeather[];
  wind_deg: number;
  wind_gust: number;
  wind_speed: number;
};

export type THourlyWeather = {
  clouds: number;
  dew_point: number;
  dt: number;
  feels_like: number;
  humidity: number;
  pop: number;
  pressure: number;
  temp: number;
  uvi: number;
  visibility: number;
  weather: TWeather[];
  wind_deg: number;
  wind_gust: number;
  rain?: { ["1h"]: number };
};

export type WeatherDataType = {
  alerts: TAlert[];
  current: TCurrentWeather;
  daily: TDailyWeather[];
  hourly: THourlyWeather[];
  lat: number;
  lon: number;
  minutely: { dt: number; precipitation: number }[];
  timezone: string;
  timezone_offset: number;
};

export type TCurrentWeatherData = {
  coord: {
    lon: number;
    lat: number;
  };
  weather: TWeather[];
  base: string;
  name: string;
  main: {
    temp: number;
    feels_like: number;
    pressure: number;
    humidity: number;
    temp_min: number;
    temp_max: number;
    sea_level: number;
    grnd_level: number;
  };
  visibility: number;
  wind: {
    speed: number;
    deg: number;
    gust: number;
  };
  clouds: {
    all: number;
  };
  rain?: {
    ["1h"]: number;
  };
  show?: {
    ["1h"]: number;
  };
  sys: {
    type: number;
    country: string;
    id: number;
    message?: string;
    sunrise: number;
    sunset: number;
  };
};
