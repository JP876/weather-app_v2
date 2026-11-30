import Dexie, { type Table } from "dexie";

import type { TCity, TWeatherData } from "@weather-sphere/types";

type WeatherDataDB = TWeatherData & { id: number };

export class WeatherSphereDB extends Dexie {
  cities!: Table<TCity, number>;
  weatherData!: Table<WeatherDataDB, number>;

  constructor() {
    super("WeatherSphereDB");
    this.version(2).stores({
      cities: "id, population, city, city_ascii, country, timezone",
      weatherData: "id",
    });
  }
}

export const db = new WeatherSphereDB();
