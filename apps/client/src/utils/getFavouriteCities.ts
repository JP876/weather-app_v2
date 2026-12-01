import type { TCity } from "@weather-sphere/types";
import { withCatch } from "@weather-sphere/utils";

const getFavouriteCities = async () => {
  return withCatch<TCity[]>(
    new Promise((resolve, reject) => {
      try {
        const cities = localStorage.getItem("favouriteCities");
        if (!cities) throw new Error("Favourite cities not found");
        resolve(JSON.parse(cities));
      } catch (err) {
        reject(err);
      }
    }),
  );
};

export default getFavouriteCities;
