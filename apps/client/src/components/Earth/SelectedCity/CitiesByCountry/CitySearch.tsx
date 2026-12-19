import ClearIcon from "@mui/icons-material/Clear";
import { IconButton, InputAdornment, TextField } from "@mui/material";
import { atom, getDefaultStore, useAtom, useAtomValue } from "jotai";
import { memo, useEffect, useRef } from "react";

import { citiesByCountryFuseAtom, searchValueAtom, selectedCountryAtom } from "../../../../atoms";
import scrollCitiesList from "../../../../utils/scrollCitiesList";
import { LIST_ID } from "./CitiesList";

const isFuseAvailableAtom = atom((get) => !!get(citiesByCountryFuseAtom));

const CitySearch = () => {
  const justMounted = useRef(true);

  const [value, setValue] = useAtom(searchValueAtom);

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
            <InputAdornment position="end">
              <IconButton
                size="small"
                onClick={handleClear}
                disabled={!isFuseAvailable || value === ""}
              >
                <ClearIcon fontSize="small" />
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
};

export default memo(CitySearch);
