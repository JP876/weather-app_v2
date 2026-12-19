import { atom, useAtomValue, useSetAtom } from "jotai";
import { useEffect, useState } from "react";

import type { TCity } from "@weather-sphere/types";
import { withCatch } from "@weather-sphere/utils";
import {
  citiesByCountryFuseAtom,
  citiesFetchInfoAtom,
  selectedCityAtom,
  updateCountryFuseAtom,
} from "../../../atoms";
import useSnackbar from "../../../hooks/useSnackbar";
import calcCoordToPos from "../../../utils/calcCoordToPos";
import { db } from "../../../utils/db";
import useFetchCitiesByCountry from "../hooks/useFetchCitiesByCountry";
import SinglePoint from "../SinglePoint";

const isLoadingCitiesAtom = atom((get) => get(citiesFetchInfoAtom).isLoading);

const CitiesMain = () => {
  const [capitalCities, setCapitalCities] = useState<TCity[] | null>(null);

  const isLoadingCities = useAtomValue(isLoadingCitiesAtom);

  const setSelectedCity = useSetAtom(selectedCityAtom);
  const updateFuseByCountry = useSetAtom(updateCountryFuseAtom);
  const setFuse = useSetAtom(citiesByCountryFuseAtom);

  const [handleFetch] = useFetchCitiesByCountry();
  const { openSnackbar } = useSnackbar();

  const handleOnClick = async (city: TCity) => {
    const position = calcCoordToPos({ lat: +city.lat, lng: +city.lng });
    setSelectedCity({ ...city, position });
    setFuse(null);

    const [error] = await handleFetch(city.country);
    if (error) {
      openSnackbar({
        severity: "error",
        message: `Something went wrong while loading cities for ${city.country}. Please try again in a moment.`,
      });
      return;
    }
    updateFuseByCountry();
  };

  useEffect(() => {
    if (!isLoadingCities) {
      (async () => {
        const [, cities] = await withCatch(
          db.cities
            .filter((city) => city.capital === "primary" && +city.population > 100_000)
            .toArray(),
        );
        if (cities) setCapitalCities(cities);
      })();
    }
  }, [isLoadingCities]);

  if (!Array.isArray(capitalCities)) return null;

  return capitalCities.map((city: TCity) => (
    <SinglePoint
      key={city.id}
      lat={+city.lat}
      lon={+city.lng}
      onClick={() => handleOnClick(city)}
    />
  ));
};

export default CitiesMain;
