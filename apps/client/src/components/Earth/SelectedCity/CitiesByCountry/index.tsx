import { Stack } from "@mui/material";
import { memo } from "react";

import CitiesList from "./CitiesList";
import CitySearch from "./CitySearch";

const CitiesByCountry = () => {
  return (
    <Stack gap={2} sx={{ overflow: "auto" }}>
      <CitySearch />
      <CitiesList />
    </Stack>
  );
};

export default memo(CitiesByCountry);
