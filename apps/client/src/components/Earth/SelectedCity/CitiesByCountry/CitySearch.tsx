import ClearIcon from "@mui/icons-material/Clear";
import { CircularProgress, IconButton, InputAdornment, Stack, TextField } from "@mui/material";
import { atom, getDefaultStore, useAtomValue, useSetAtom } from "jotai";
import { memo, useEffect, useRef } from "react";

import {
  citiesByCountryFetchInfoAtom,
  citiesByCountryFuseAtom,
  selectedCountryAtom,
} from "../../../../atoms";
import {
  currentValueAtom,
  debouncedValueAtom,
  isDebouncingAtom,
} from "../../../../atoms/atomWithDebounce";
import scrollCitiesList from "../../../../utils/scrollCitiesList";
import { LIST_ID } from "./CitiesList";

const isFuseAvailableAtom = atom((get) => !!get(citiesByCountryFuseAtom));
const isLoadingAtom = atom((get) => !!get(citiesByCountryFetchInfoAtom).isLoading);

const SearchProgress = memo(() => {
  const isDebouncing = useAtomValue(isDebouncingAtom);
  const isLoading = useAtomValue(isLoadingAtom, { store: getDefaultStore() });

  return (
    <InputAdornment
      position="end"
      sx={(theme) => ({
        opacity: +(isDebouncing || isLoading),
        transition: theme.transitions.create(["opacity"]),
      })}
    >
      <CircularProgress size={20} />
    </InputAdornment>
  );
});

const CitySearch = () => {
  const justMounted = useRef(true);

  const value = useAtomValue(currentValueAtom);
  const setValue = useSetAtom(debouncedValueAtom);

  const selectedCountry = useAtomValue(selectedCountryAtom, { store: getDefaultStore() });
  const isFuseAvailable = useAtomValue(isFuseAvailableAtom, { store: getDefaultStore() });

  const handleOnChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setValue(value);
    scrollCitiesList({ behavior: "smooth" }, LIST_ID);
  };

  const handleClear = () => {
    setValue("");
    scrollCitiesList({ behavior: "smooth" }, LIST_ID);
  };

  useEffect(() => {
    if (selectedCountry && !justMounted.current) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setValue("");
    }
    justMounted.current = false;
  }, [selectedCountry]);

  return (
    <TextField
      size="small"
      variant="outlined"
      placeholder="Search city..."
      fullWidth
      disabled={!isFuseAvailable}
      value={value}
      onChange={handleOnChange}
      slotProps={{
        input: {
          endAdornment: (
            <Stack sx={{ flexDirection: "row", alignItems: "center" }}>
              <SearchProgress />
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  onClick={handleClear}
                  disabled={!isFuseAvailable || value === ""}
                >
                  <ClearIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            </Stack>
          ),
        },
      }}
    />
  );
};

export default memo(CitySearch);
