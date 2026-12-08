import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import type { Vector3 } from "three";
import Fuse from "fuse.js";

import type { TWeatherData, TCity } from "@weather-sphere/types";
import type {
  TCityItem,
  TFetchInfo,
  TGeneralSettings,
  TModalNames,
  TSnackbarAtom,
  TUserSettings,
} from "./types";

const initialFetchInfo: { data: null; isLoading: false; error: false } = {
  data: null,
  isLoading: false,
  error: false,
};

export const citiesFetchInfoAtom = atom<TFetchInfo<TCity[]>>(initialFetchInfo);
export const weatherFetchInfoAtom = atom<TFetchInfo<TWeatherData>>(initialFetchInfo);

export const lastTimeUpdatedAtom = atom((get) => {
  const data = get(weatherFetchInfoAtom).data;
  if (!data) return null;
  return new Date(data.current.dt * 1_000);
});

export const currentWeatherDataAtom = atom((get) => {
  const data = get(weatherFetchInfoAtom).data;
  const units = get(userSettingsAtom).units;

  if (!data) return null;

  const temp = units === "imperial" ? "\u00B0F" : "\u00B0C";
  // const windSpeed = units === "imperial" ? "miles/hour" : "meter/sec";

  const w = data.current;

  return {
    ...w,
    temp: `${w.temp.toFixed(1)}${temp}`,
    feels_like: `${w.feels_like.toFixed(1)}${temp}`,
    humidity: `${w.humidity}%`,
    clouds: `${w.clouds}%`,
  };
});

export const searchValueAtom = atom("");

let fuse: Fuse<TCity> | null = null;

const setFuse = (data: TCity[]) => {
  return new Fuse<TCity>(data, {
    includeScore: true,
    includeMatches: true,
    threshold: 0.5,
    keys: [
      { name: "city", weight: 1 },
      { name: "country", weight: 0.8 },
    ],
  });
};

export const filteredCitiesAtom = atom((get) => {
  const value = get(searchValueAtom);
  const cities = get(citiesFetchInfoAtom).data;

  if (!Array.isArray(cities)) return null;
  if (value === "") return cities;

  if (fuse === null) fuse = setFuse(cities);

  return fuse.search({ $or: [{ city: value }, { country: value }] }).map((el) => ({ ...el.item }));
});

export const favouriteCitiesAtom = atomWithStorage<TCity[] | null>("favouriteCities", []);

export const addFavouriteCityAtom = atom(null, (get, set, value: TCity) => {
  const prevValue = get(favouriteCitiesAtom);
  const nextValue = [...(prevValue || []), { ...value }];

  const cityIds = new Set(nextValue.map((c) => c.id));
  const final = [...cityIds].reduce<TCity[]>((acc, id) => {
    const foundCity = nextValue.find((c) => c.id === id);
    return foundCity ? [...acc, foundCity] : acc;
  }, []);

  set(favouriteCitiesAtom, final);
});

export const removeFavouriteCityAtom = atom(null, (get, set, value: string) => {
  const prevValue = get(favouriteCitiesAtom);
  if (!Array.isArray(prevValue) || prevValue?.length === 0) {
    return;
  }
  const final = prevValue.filter((c) => c.id.toString() !== value);
  set(favouriteCitiesAtom, final);
});

export const snackbarAtom = atom<TSnackbarAtom>({ open: false, message: "" });

export const initialCityDescription: TCityItem = {
  flag: "show",
  isCapital: "show",
  topLeft: "city",
  topRight: "coordinates",
  bottomLeft: "country",
  bottomRight: "localtime",
};

const generalSettings: TGeneralSettings = {
  units: "metric",
  dateFormat: "HH:mm:ss dd/MMM/yyyy",
  leftClick: "add",
  middleClick: "navigate",
  cityItem: initialCityDescription,
};

export const userSettingsAtom = atomWithStorage<TUserSettings>("settings", {
  daily: { list: true, graph: true },
  hourly: { cards: true, graph: true },
  ...generalSettings,
});

export const selectedCityAtom = atom<(TCity & { position: Vector3 }) | null>(null);
export const citiesByCountry = atom<TCity[] | null>(null);

type TModalValue = { open: boolean; details?: Record<string, any> };
const INITIAL_MODAL: Record<TModalNames, TModalValue> = {
  settings: { open: false },
  attributions: { open: false },
  chat: { open: false },
};

export const modalAtom = atom<Record<TModalNames, TModalValue>>(INITIAL_MODAL);

export const openModalAtom = atom(
  null,
  (get, set, value: { name: string } & Pick<TModalValue, "details">) => {
    const prevData = get(modalAtom);
    set(modalAtom, { ...(prevData || {}), [value.name]: { open: true, ...value.details } });
  },
);

export const closeModalAtom = atom(null, (get, set, value: { name: string }) => {
  let prevData = get(modalAtom);
  set(modalAtom, { ...prevData, [value.name]: { open: false } });
});

export const openConfirmSettingsAtom = atom(false);
export const generalSettingAtom = atom<TGeneralSettings>(generalSettings);
