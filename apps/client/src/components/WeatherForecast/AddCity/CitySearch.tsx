import ClearIcon from "@mui/icons-material/Clear";
import { CircularProgress, IconButton, InputAdornment, Stack, TextField } from "@mui/material";
import { atom, useAtomValue, useSetAtom } from "jotai";
import { memo } from "react";

import { citiesFetchInfoAtom } from "../../../atoms";
import {
  currentValueAtom,
  debouncedValueAtom,
  isDebouncingAtom,
} from "../../../atoms/atomWithDebounce";
import scrollCitiesList from "../../../utils/scrollCitiesList";
import { LIST_ID } from "./CityList";

const isLoadingInitialAtom = atom((get) => get(citiesFetchInfoAtom).isLoading === "INITIAL");
const errorsAtom = atom((get) => get(citiesFetchInfoAtom).error);

const isLoadingAtom = atom((get) => !!get(citiesFetchInfoAtom).isLoading);

const SearchProgress = memo(() => {
  const isDebouncing = useAtomValue(isDebouncingAtom);
  const isLoading = useAtomValue(isLoadingAtom);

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
  const value = useAtomValue(currentValueAtom);
  const setValue = useSetAtom(debouncedValueAtom);

  const isLoadingInitial = useAtomValue(isLoadingInitialAtom);
  const error = useAtomValue(errorsAtom);

  const handleOnChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;

    scrollCitiesList({ behavior: "auto" }, LIST_ID);
    setValue(value);
  };

  const handleClear = () => {
    scrollCitiesList({}, LIST_ID);
    setValue("");
  };

  return (
    <TextField
      size="small"
      variant="outlined"
      placeholder="Search city/location..."
      fullWidth
      value={value}
      onChange={handleOnChange}
      disabled={isLoadingInitial || !!error}
      slotProps={{
        input: {
          endAdornment: (
            <Stack sx={{ flexDirection: "row", alignItems: "center" }}>
              <SearchProgress />
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  onClick={handleClear}
                  disabled={isLoadingInitial || !!error || value === ""}
                >
                  <ClearIcon />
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
