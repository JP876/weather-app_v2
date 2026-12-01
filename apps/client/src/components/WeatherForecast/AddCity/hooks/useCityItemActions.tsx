import { useAtomValue, useSetAtom } from "jotai";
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

const useCityItemActions = (cityInfo: TCity | null) => {
  const favouriteCities = useAtomValue(favouriteCitiesAtom);
  const isFavourite = (favouriteCities || []).some((city) => {
    return city?.id ? city.id.toString() === cityInfo?.id.toString() : false;
  });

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

  return { favouriteCities, isFavourite, navigateToFavouriteCity, saveFavouriteCity };
};

export default useCityItemActions;
