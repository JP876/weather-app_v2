import { useSetAtom } from "jotai";
import { useCallback, useEffect, useRef } from "react";
import { citiesByCountryFetchInfoAtom } from "../../../atoms";
import type { TCity } from "@weather-sphere/types";
import { readCitiesDB } from "../../../utils/db";
import { withCatch } from "@weather-sphere/utils";

const useFetchCitiesByCountry = () => {
  const controllerRef = useRef<AbortController | null>(null);
  const setCitiesByCountryFetchInfo = useSetAtom(citiesByCountryFetchInfoAtom);

  const handleFetch = useCallback(async (country: string): Promise<[Error] | [null]> => {
    const controller = new AbortController();
    controllerRef.current = controller;
    const { signal } = controller;

    setCitiesByCountryFetchInfo({ error: false, data: null, isLoading: "INITIAL" });

    const updateCities = (cities: TCity[]) => {
      setCitiesByCountryFetchInfo((prevValue) => ({
        isLoading: "BATCH",
        error: false,
        data: [...(prevValue.data || []), ...cities],
      }));
    };

    const readCityData = async (onNextBatch: (cities: TCity[]) => Promise<void>) => {
      for await (const batch of readCitiesDB({
        signal: signal,
        batchSize: 100,
        query: (db, offset, batchSize) => {
          return db
            .orderBy("population")
            .filter((city) => city.country === country)
            .reverse()
            .offset(offset)
            .limit(batchSize)
            .toArray();
        },
      })) {
        await onNextBatch(batch);
      }
    };

    const [error] = await withCatch(readCityData(async (cities) => updateCities(cities)));

    if (error) {
      setCitiesByCountryFetchInfo({
        data: null,
        isLoading: false,
        error: { type: "INDEXED_DB_ERROR", msg: error.message, cause: error.cause },
      });
      return [error];
    }

    setCitiesByCountryFetchInfo((prevValue) => ({ ...prevValue, isLoading: false }));
    return [null];
  }, []);

  useEffect(() => {
    return () => {
      if (controllerRef.current) controllerRef.current.abort();
    };
  }, []);

  return [handleFetch];
};

export default useFetchCitiesByCountry;
