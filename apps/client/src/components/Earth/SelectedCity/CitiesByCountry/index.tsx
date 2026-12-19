import { Stack } from "@mui/material";
import { atom, getDefaultStore, useAtomValue } from "jotai";
import { memo } from "react";

import { citiesByCountryFetchInfoAtom } from "../../../../atoms";
import CitiesList from "./CitiesList";
import CitySearch from "./CitySearch";

const isLoadingAtom = atom((get) => get(citiesByCountryFetchInfoAtom).isLoading === "INITIAL");

const CitiesByCountry = () => {
  const isLoading = useAtomValue(isLoadingAtom, { store: getDefaultStore() });

  return (
    <Stack gap={2} sx={{ overflow: "auto" }}>
      <CitySearch />
      <CitiesList isLoading={isLoading} />
    </Stack>
  );
};

export default memo(CitiesByCountry);
