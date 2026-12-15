import { Box } from "@mui/material";
import { atom, useAtomValue } from "jotai";
import { AutoSizer, List, type ListRowProps } from "react-virtualized";

import { citiesFetchInfoAtom, filteredCitiesAtom } from "../../../../atoms";
import CityListSkeleton from "../CityListSkeleton";
import useCityListHeight from "../hooks/useCityListHeight";
import CityListItem from "./CityListItem";

export const LIST_ID = "cities_list_all";

const citiesLengthAtom = atom((get) => {
  const filteredCities = get(filteredCitiesAtom);
  return filteredCities?.length || 100;
});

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

const CityList = () => {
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
};

export default CityList;
