import Dexie, { type Table } from "dexie";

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

export async function* readCitiesDB(options: { signal?: AbortSignal; batchSize?: number } = {}) {
  let offset = 0;
  const { signal, batchSize = 1_000 } = options;

  while (!signal?.aborted) {
    const batch = await db.cities
      .orderBy("population")
      .reverse()
      .offset(offset)
      .limit(batchSize)
      .toArray();

    if (batch.length === 0) return;

    yield batch;
    offset += batch.length;

    if (batch.length < batchSize) return;
  }
}
