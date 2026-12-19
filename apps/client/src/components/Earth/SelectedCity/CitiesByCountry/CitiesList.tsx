import { Box, Skeleton, Stack, Typography } from "@mui/material";
import { getDefaultStore, useAtomValue } from "jotai";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { AutoSizer, List, type ListRowProps } from "react-virtualized";

import { citiesByCountryAtom, citiesByCountryFuseAtom, searchValueAtom } from "../../../../atoms";
import type { FetchInfoLoadingTypes } from "../../../../atoms/types";
import CityListItem from "./CityListItem";

export const LIST_ID = "cities_list_by_country";

const CitiesList = ({ isLoading }: { isLoading: FetchInfoLoadingTypes | boolean }) => {
  const searchValue = useAtomValue(searchValueAtom);

  const fuse = useAtomValue(citiesByCountryFuseAtom, { store: getDefaultStore() });
  const citiesData = useAtomValue(citiesByCountryAtom, { store: getDefaultStore() });

  const [height, setHeight] = useState(0);

  const cities = useMemo(() => {
    if (!citiesData) return null;
    if (!searchValue || !fuse) return citiesData;
    return fuse
      .search({ $or: [{ city: searchValue }, { city_ascii: searchValue }] })
      .map((el) => ({ ...el.item }));
  }, [citiesData, fuse, searchValue]);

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

  if (isLoading === "INITIAL") {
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

export default memo(CitiesList);
