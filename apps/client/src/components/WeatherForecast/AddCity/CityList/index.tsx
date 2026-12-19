import { Box } from "@mui/material";
import { atom, useAtomValue, useSetAtom } from "jotai";
import { AutoSizer, List, type ListRowProps } from "react-virtualized";
import { memo, useEffect } from "react";

import { citiesFetchInfoAtom, citiesFuseAtom, filteredCitiesAtom } from "../../../../atoms";
import { debouncedValueAtom } from "../../../../atoms/atomWithDebounce";
import CityListSkeleton from "../CityListSkeleton";
import useCityListHeight from "../hooks/useCityListHeight";
import CityListItem from "./CityListItem";

export const LIST_ID = "cities_list_all";

const rowRenderer = ({ index, key, style }: ListRowProps) => {
  return (
    <Box key={key} style={style}>
      <CityListItem index={index} />
    </Box>
  );
};

const listStyle: React.CSSProperties = {
  padding: "1rem",
  overflow: "auto",
  scrollbarWidth: "thin",
  scrollBehavior: "smooth",
  scrollMargin: 0,
};

const citiesAtom = atom((get) => get(citiesFetchInfoAtom).data);

const citiesLengthAtom = atom((get) => {
  const filteredCities = get(filteredCitiesAtom);
  return filteredCities?.length || 100;
});

const CityListContainer = ({ children }: { children: React.ReactNode }) => {
  const debouncedValue = useAtomValue(debouncedValueAtom);
  const cities = useAtomValue(citiesAtom);
  const fuse = useAtomValue(citiesFuseAtom);

  const setFilteredCities = useSetAtom(filteredCitiesAtom);

  useEffect(() => {
    if (Array.isArray(cities)) {
      if (!fuse || debouncedValue === "") {
        setFilteredCities(cities);
      } else {
        const result = fuse
          .search({ $or: [{ city: debouncedValue }, { country: debouncedValue }] })
          .map((el) => ({ ...el.item }));
        setFilteredCities(result);
      }
    }
  }, [cities, debouncedValue, fuse]);

  return children;
};

const CityListMain = memo(() => {
  const { error, data } = useAtomValue(citiesFetchInfoAtom);
  const citiesLength = useAtomValue(citiesLengthAtom);

  const { height } = useCityListHeight();

  if (!!error || !Array.isArray(data)) {
    return <CityListSkeleton />;
  }

  return (
    <AutoSizer disableHeight>
      {({ width }) => (
        <List
          id={LIST_ID}
          width={width}
          height={height || 760}
          rowCount={citiesLength}
          rowHeight={64}
          rowRenderer={rowRenderer}
          style={listStyle}
        />
      )}
    </AutoSizer>
  );
});

const CityList = () => {
  return (
    <CityListContainer>
      <CityListMain />
    </CityListContainer>
  );
};

export default CityList;
