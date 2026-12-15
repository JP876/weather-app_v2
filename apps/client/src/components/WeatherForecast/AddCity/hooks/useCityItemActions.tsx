import { atom, getDefaultStore, useAtomValue, useSetAtom } from "jotai";
import { useLocation } from "wouter";

import type { TCity } from "@weather-sphere/types";
import {
  addFavouriteCityAtom,
  favouriteCitiesAtom,
  removeFavouriteCityAtom,
} from "../../../../atoms";
import { FAV_CITY_LIMIT } from "../../../../consts";
import useSnackbar from "../../../../hooks/useSnackbar";
import { db } from "../../../../utils/db";
import { useMemo } from "react";

const useCityItemActions = (cityInfo: TCity | null) => {
  const isFavouriteAtom = useMemo(() => {
    return atom((get) => {
      const value = get(favouriteCitiesAtom);
      return (value || []).some((city) => {
        return city?.id ? city.id.toString() === cityInfo?.id.toString() : false;
      });
    });
  }, [cityInfo?.id]);

  const isFavourite = useAtomValue(isFavouriteAtom);

  const addFavouriteCity = useSetAtom(addFavouriteCityAtom);
  const removeFavouriteCity = useSetAtom(removeFavouriteCityAtom);

  const [, navigate] = useLocation();
  const { openSnackbar } = useSnackbar();

  const deleteDataFromDB = async (cityId: number) => {
    try {
      await db.weatherData.delete(cityId);
    } catch (err: unknown) {
      console.error(err);
    }
  };

  const checkLimit = () => {
    const favouriteCities = getDefaultStore().get(favouriteCitiesAtom);
    if (Array.isArray(favouriteCities) && favouriteCities.length + 1 > FAV_CITY_LIMIT) {
      openSnackbar({
        severity: "warning",
        message: "You've hit the limit — remove one to add another.",
      });
      return false;
    }
    return true;
  };

  const navigateToFavouriteCity = () => {
    if (!cityInfo) {
      console.warn("City info not found");
      return;
    }

    if (!isFavourite) {
      if (!checkLimit()) return;
      addFavouriteCity(cityInfo);
    }
    setTimeout(() => navigate(`/${cityInfo.id}`, { transition: true }), 0);
  };

  const saveFavouriteCity = () => {
    if (!cityInfo) {
      console.warn("City info not found");
      return;
    }

    if (!isFavourite && !checkLimit()) {
      return;
    }

    if (isFavourite) {
      deleteDataFromDB(+cityInfo.id);
      removeFavouriteCity(cityInfo.id.toString());
    } else {
      addFavouriteCity(cityInfo);
    }
  };

  return { isFavourite, navigateToFavouriteCity, saveFavouriteCity };
};

export default useCityItemActions;
