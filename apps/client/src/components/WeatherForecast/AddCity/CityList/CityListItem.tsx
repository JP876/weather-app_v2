import React, { memo, useMemo } from "react";
import { atom, useAtomValue } from "jotai";

import {
  citiesFetchInfoAtom,
  citiesFuseAtom,
  filteredCitiesAtom,
  userSettingsAtom,
} from "../../../../atoms";
import { CityListItemContainer } from "../styledComps";
import CityInfo from "./CityInfo";
import useCityItemActions from "../hooks/useCityItemActions";
import { debouncedValueAtom } from "../../../../atoms/atomWithDebounce";

type CityListItemType = {
  index: number;
};

const clickActionsAtom = atom((get) => {
  const { leftClick, middleClick } = get(userSettingsAtom);
  return { leftClick, middleClick };
});

const CityListItem = ({ index }: CityListItemType) => {
  const { leftClick, middleClick } = useAtomValue(clickActionsAtom);

  const cityInfoAtom = useMemo(() => {
    return atom((get) => {
      const searchValue = get(debouncedValueAtom);
      const cities = get(citiesFetchInfoAtom).data;
      const fuse = get(citiesFuseAtom);
      const data = get(filteredCitiesAtom);

      return data ? data[index] : null;
    });
  }, [index]);
  const cityInfo = useAtomValue(cityInfoAtom);

  const { isFavourite, navigateToFavouriteCity, saveFavouriteCity } = useCityItemActions(cityInfo);

  const onClick = () => {
    switch (leftClick) {
      case "navigate":
        navigateToFavouriteCity();
        break;
      case "add":
      default:
        saveFavouriteCity();
    }
  };

  const onAuxClick = (event: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
    if (event.button !== 1) return;

    switch (middleClick) {
      case "add":
        saveFavouriteCity();
        break;
      case "navigate":
      default:
        navigateToFavouriteCity();
    }
  };

  if (!cityInfo) return null;

  return (
    <CityListItemContainer
      id={`city_container-${index}`}
      direction="row"
      alignItems="center"
      justifyContent="space-between"
      isFavourite={isFavourite}
      onClick={onClick}
      onAuxClick={onAuxClick}
    >
      <CityInfo
        isFavourite={isFavourite}
        iso2={cityInfo.iso2}
        city={cityInfo.city}
        country={cityInfo.country}
        lat={cityInfo.lat}
        lng={cityInfo.lng}
        timezone={cityInfo.timezone}
        capital={cityInfo.capital}
      />
    </CityListItemContainer>
  );
};

export default memo(CityListItem);
