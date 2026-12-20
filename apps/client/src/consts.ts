import type { TModelOption } from "./types";

export const CONTAINER_PADDING = 1;
export const NUM_OF_COLUMNS = 14;
export const GRID_GAP = 4;

export const REFETCH_LIMIT = 10;
export const FAV_CITY_LIMIT = 20;

export const MODEL_OPTIONS: TModelOption[] = [
  // {
  //   name: "Gemma 4 E4B (web)",
  //   fullName: "gemma-4-E4B-it-web.litertlm",
  //   url: "https://huggingface.co/litert-community/gemma-4-E4B-it-litert-lm/resolve/main/gemma-4-E4B-it-web.litertlm",
  //   size: "2.97 GB",
  // },
  {
    name: "Gemma 4 E2B (web)",
    fullName: "gemma-4-E2B-it-web.litertlm",
    url: "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/gemma-4-E2B-it-web.litertlm",
    visitUrl: "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm",
    size: "2.01 GB",
  },
] as const;
