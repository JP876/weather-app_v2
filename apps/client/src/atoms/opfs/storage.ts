import { atom } from "jotai";

import OpfsStorage from "../../utils/OpfsStorage";
import { STORAGE_FOLDER } from "./consts";

export const storageAtom = atom(() => new OpfsStorage(STORAGE_FOLDER));
