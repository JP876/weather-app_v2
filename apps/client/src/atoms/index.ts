import Fuse from "fuse.js";
import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import type { Vector3 } from "three";

import type { TCity, TWeatherData } from "@weather-sphere/types";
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
export const citiesByCountryFetchInfoAtom = atom<TFetchInfo<TCity[]>>(initialFetchInfo);

export const citiesByCountryAtom = atom((get) => {
  return get(citiesByCountryFetchInfoAtom).data;
});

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

export const citiesFuseAtom = atom<Fuse<TCity> | null>(null);
export const citiesByCountryFuseAtom = atom<Fuse<TCity> | null>(null);

export const updateFuseAtom = atom(null, (_get, set, cities: TCity[]) => {
  if (!cities) return null;

  const fuse = new Fuse<TCity>(cities, {
    includeScore: true,
    includeMatches: true,
    threshold: 0.5,
    distance: 80,
    location: 0,
    keys: [
      { name: "city", weight: 1 },
      { name: "country", weight: 0.8 },
    ],
  });
  set(citiesFuseAtom, fuse);
});

export const updateCountryFuseAtom = atom(null, (get, set) => {
  const cities = get(citiesByCountryAtom);
  if (!cities) return null;

  const fuse = new Fuse<TCity>(cities, {
    includeScore: true,
    includeMatches: true,
    threshold: 0.5,
    distance: 60,
    findAllMatches: true,
    keys: [
      { name: "city", weight: 2 },
      { name: "city_ascii", weight: 0.9 },
    ],
  });
  set(citiesByCountryFuseAtom, fuse);
});

export const filteredCitiesAtom = atom((get) => {
  const value = get(searchValueAtom);
  const cities = get(citiesFetchInfoAtom).data;
  const fuse = get(citiesFuseAtom);

  if (!fuse || value === "") return cities;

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
export const selectedCountryAtom = atom((get) => {
  return get(selectedCityAtom)?.country;
});

type TModalValue = { open: boolean; details?: Record<string, any> };
const INITIAL_MODAL: Record<TModalNames, TModalValue> = {
  settings: { open: false },
  attributions: { open: false },
  chat: { open: false },
  downloadModel: { open: false },
  deleteModel: { open: false },
  closeSettings: { open: false },
};

export const modalAtom = atom<Record<TModalNames, TModalValue>>(INITIAL_MODAL);

export const openModalAtom = atom(
  null,
  (get, set, value: { name: string; details?: TModalValue["details"] }) => {
    const prevData = get(modalAtom);
    set(modalAtom, { ...(prevData || {}), [value.name]: { open: true, details: value.details } });
  },
);

export const closeModalAtom = atom(null, (get, set, value: { name: string }) => {
  let prevData = get(modalAtom);
  set(modalAtom, { ...prevData, [value.name]: { open: false } });
});

export const generalSettingAtom = atom<TGeneralSettings>(generalSettings);

export const activeModelAtom = atomWithStorage<{ fullName: string } | null>("activeModel", null);

export const updateActiveModelAtom = atom(null, (_get, set, value: { fullName: string } | null) => {
  set(activeModelAtom, value);
});

export const activateModelAtom = atom(null, (get, set, value: { fullName: string }) => {
  const prevValue = get(activeModelAtom);
  if (prevValue?.fullName) return;
  set(activeModelAtom, { fullName: value.fullName });
});
