import ClearIcon from "@mui/icons-material/Clear";
import { IconButton, InputAdornment, TextField } from "@mui/material";
import { atom, useAtom, useAtomValue, useSetAtom } from "jotai";
import { memo } from "react";

import { citiesFetchInfoAtom, searchValueAtom } from "../../../atoms";
import scrollCitiesList from "../../../utils/scrollCitiesList";
import { LIST_ID } from "./CityList";

const isLoadingInitialAtom = atom((get) => get(citiesFetchInfoAtom).isLoading === "INITIAL");
const errorsAtom = atom((get) => get(citiesFetchInfoAtom).error);

const ClearSearchValue = memo(({ value }: { value: string }) => {
  const setValue = useSetAtom(searchValueAtom);

  const isLoadingInitial = useAtomValue(isLoadingInitialAtom);
  const error = useAtomValue(errorsAtom);

  const handleClear = () => {
    scrollCitiesList({}, LIST_ID);
    setValue("");
  };

  return (
    <IconButton
      size="small"
      onClick={handleClear}
      disabled={isLoadingInitial || !!error || value === ""}
    >
      <ClearIcon />
    </IconButton>
  );
});

const CitySearch = () => {
  const [value, setValue] = useAtom(searchValueAtom);

  const isLoadingInitial = useAtomValue(isLoadingInitialAtom);
  const error = useAtomValue(errorsAtom);

  const handleOnChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;

    scrollCitiesList({ behavior: "auto" }, LIST_ID);
    setValue(value);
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
            <InputAdornment position="end">
              <ClearSearchValue value={value} />
            </InputAdornment>
          ),
        },
      }}
    />
  );
};

export default memo(CitySearch);
