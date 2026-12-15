import { atom, useAtomValue, useSetAtom } from "jotai";
import { useCallback, useEffect, useMemo, useRef } from "react";

import { type TCity } from "@weather-sphere/types";
import { withCatch } from "@weather-sphere/utils";
import { citiesFetchInfoAtom, updateFuseAtom } from "../atoms";
import type { FetchInfoError } from "../atoms/types";
import { db } from "../utils/db";
import readNdjson from "../utils/readNdjson";

const BATCH_SIZE = 1_000;

const readCityData = async (
  signal: AbortSignal,
  onNextBatch: (cities: TCity[], isFinal: boolean) => Promise<void>,
) => {
  const batch: TCity[] = [];

  for await (const city of readNdjson<TCity>("/data/cities.v1.ndjson", {
    signal: signal,
  })) {
    batch.push({ ...city, id: +city.id, population: +city.population });
    if (batch.length >= BATCH_SIZE) {
      await onNextBatch(batch.splice(0), false);
    }
  }
  await onNextBatch(batch, true);
};

async function* readCitiesFromDb(signal: AbortSignal) {
  let offset = 0;

  while (!signal.aborted) {
    const batch = await db.cities
      .orderBy("population")
      .reverse()
      .offset(offset)
      .limit(BATCH_SIZE)
      .toArray();

    if (batch.length === 0) return;

    yield batch;
    offset += batch.length;

    if (batch.length < BATCH_SIZE) return;
  }
}

const isLoadedAtom = atom((get) => {
  const { isLoading, data } = get(citiesFetchInfoAtom);
  return !isLoading && Array.isArray(data);
});

const useFetchCities = () => {
  const controller = useRef<AbortController | null>(null);
  const isLoaded = useAtomValue(isLoadedAtom);

  const setCitiesFetchInfo = useSetAtom(citiesFetchInfoAtom);
  const updateFuse = useSetAtom(updateFuseAtom);

  const updateCities = useCallback(
    async (
      batch: TCity[],
      options: { persist?: boolean; signal?: AbortSignal; isFinal?: boolean } = {},
    ) => {
      const { signal, persist, isFinal } = options;

      if (signal?.aborted) return;
      // Persist before publishing the batch, so a failed write doesn't appear
      // as successfully cached data in the UI.
      if (persist && batch.length > 0) {
        await db.cities.bulkPut(batch);
      }
      if (signal?.aborted) return;
      setCitiesFetchInfo((prev) => ({
        ...prev,
        isLoading: isFinal ? false : "BATCH",
        data: [...(prev.data ?? []), ...batch],
      }));
    },
    [],
  );

  const handleFetch = useCallback(async () => {
    // Stop a previous load before starting another.
    controller.current?.abort();

    const abortController = new AbortController();
    controller.current = abortController;
    const { signal } = abortController;

    setCitiesFetchInfo((prevValue) => ({ ...prevValue, isLoading: "INITIAL", error: false }));

    const [countError, cityCount] = await withCatch(db.cities.count());
    if (signal.aborted) return;

    if (!countError && cityCount < 0) {
      const readCityData = async (onNextBatch: (cities: TCity[]) => Promise<void>) => {
        for await (const batch of readCitiesFromDb(signal)) {
          await onNextBatch(batch);
        }
      };
      const [error] = await withCatch(
        readCityData(async (cities) => updateCities(cities, { signal })),
      );

      if (error) {
        setCitiesFetchInfo({
          data: null,
          isLoading: false,
          error: { msg: error.message, cause: error.cause, type: "INDEXED_DB_ERROR" },
        });
      }
      setCitiesFetchInfo((prevState) => ({ ...prevState, isLoading: false }));
      return;
    }

    const [readError] = await withCatch(
      readCityData(signal, async (cities, isFinal) =>
        updateCities(cities, { signal, isFinal, persist: true }),
      ),
    );
    let error: FetchInfoError | false = false;

    if (readError) {
      error = {
        msg: readError.message,
        cause: readError.cause,
        type: controller.current.signal.aborted ? "ABORT_ERROR" : "API_ERROR",
      };
    }
    setCitiesFetchInfo((prevState) => ({ ...prevState, isLoading: false, error }));
  }, []);

  useEffect(() => {
    if (isLoaded) updateFuse();
  }, [isLoaded]);

  return useMemo(() => ({ handleFetch }), [handleFetch]);
};

export default useFetchCities;
