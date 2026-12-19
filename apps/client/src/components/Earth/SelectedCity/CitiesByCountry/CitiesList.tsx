import { Box, Skeleton, Stack, Typography } from "@mui/material";
import { atom, getDefaultStore, useAtomValue, useSetAtom } from "jotai";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { AutoSizer, List, type ListRowProps } from "react-virtualized";

import {
  citiesByCountryAtom,
  citiesByCountryFetchInfoAtom,
  citiesByCountryFuseAtom,
  filteredCitiesAtom,
} from "../../../../atoms";
import { debouncedValueAtom } from "../../../../atoms/atomWithDebounce";
import CityListItem from "./CityListItem";

export const LIST_ID = "cities_list_by_country";

const CitiesListContainer = ({ children }: { children: React.ReactNode }) => {
  const debouncedValue = useAtomValue(debouncedValueAtom);

  const fuse = useAtomValue(citiesByCountryFuseAtom, { store: getDefaultStore() });
  const cities = useAtomValue(citiesByCountryAtom, { store: getDefaultStore() });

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

const isLoadingAtom = atom((get) => get(citiesByCountryFetchInfoAtom).isLoading === "INITIAL");

const CitiesListMain = () => {
  const [height, setHeight] = useState(0);
  const isLoadingInitial = useAtomValue(isLoadingAtom, { store: getDefaultStore() });

  const cities = useAtomValue(filteredCitiesAtom);

  const listStyle = useMemo<React.CSSProperties>(() => {
    return {
      overflowY: "auto",
      overflowX: "hidden",
      scrollbarWidth: "thin",
      scrollBehavior: "smooth",
      scrollMargin: 0,
    };
  }, []);

  const rowRenderer = useCallback(({ index, key, style }: ListRowProps) => {
    return (
      <Box key={key} style={style}>
        <CityListItem index={index} />
      </Box>
    );
  }, []);

  useEffect(() => {
    const observer = new MutationObserver((_, observer) => {
      const el = document.getElementById("cities-by-country-container");

      if (el) {
        // clientHeight - search input - padding
        const height = el.clientHeight - 40 - 16;
        setHeight(height);
        observer.disconnect();
      }
    });

    if (Array.isArray(cities)) {
      const main = document.getElementsByTagName("main");
      observer.observe([...main][0], { childList: true, subtree: true });
    }

    return () => {
      observer.disconnect();
    };
  }, [cities]);

  if (isLoadingInitial) {
    return (
      <Stack
        sx={{
          overflow: "hidden",
          maxHeight: "calc(var(--container-height) - 40px - 16px)",
        }}
      >
        {Array.from({ length: 20 }).map((_, i) => (
          <Box key={i} sx={{ "&:not(:last-of-type)": { mt: -1.4 } }}>
            <Skeleton height={58} />
          </Box>
        ))}
      </Stack>
    );
  }

  if (!Array.isArray(cities)) return null;

  if (cities.length === 0) {
    return (
      <Typography variant="body1" textAlign="center" my={2}>
        No results
      </Typography>
    );
  }

  return (
    <AutoSizer disableHeight>
      {({ width }) => (
        <List
          id={LIST_ID}
          width={width}
          height={height || 300}
          rowCount={cities.length}
          rowHeight={46}
          rowRenderer={rowRenderer}
          style={listStyle}
        />
      )}
    </AutoSizer>
  );
};

const CitiesList = () => {
  return (
    <CitiesListContainer>
      <CitiesListMain />
    </CitiesListContainer>
  );
};

export default memo(CitiesList);
