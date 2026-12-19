import Dexie, { type PromiseExtended, type Table } from "dexie";

import type { TCity, TWeatherData } from "@weather-sphere/types";

type WeatherDataDB = TWeatherData & { id: number };

class WeatherSphereDB extends Dexie {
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

export async function* readCitiesDB(
  options: {
    signal?: AbortSignal;
    batchSize?: number;
    query?: (
      dbCities: WeatherSphereDB["cities"],
      offset: number,
      batchSize: number,
    ) => PromiseExtended<TCity[]>;
  } = {},
) {
  let offset = 0;
  const { signal, batchSize = 1_000 } = options;

  while (!signal?.aborted) {
    const query = options?.query
      ? options.query(db.cities, offset, batchSize)
      : db.cities.orderBy("population").reverse().offset(offset).limit(batchSize).toArray();
    const batch = await query;

    if (batch.length === 0) return;

    yield batch;
    offset += batch.length;

    if (batch.length < batchSize) return;
  }
}
