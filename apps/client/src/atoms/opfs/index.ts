import { atom } from "jotai";

import OpfsStorage from "../../utils/OpfsStorage";
import { STORAGE_FOLDER } from "./consts";
import type { TFileBlobAtom, TFolderDeleteState, TOpfsFileStatus } from "./types";

export const storageAtom = atom(() => new OpfsStorage(STORAGE_FOLDER));

// Keyed by fileLockName(folder, name), e.g. "opfs:models/olmo2-1b.litertlm"
// Frequent updates: status, progress, cancel, errors
export const fileStateAtom = atom<Record<string, TOpfsFileStatus>>({});
// Rare updates: the File handle for files that are present
export const fileBlobAtom = atom<TFileBlobAtom[]>([]);
export const folderDeleteStateAtom = atom<Record<string, TFolderDeleteState>>({});
export const fileExistsAtom = atom<Record<string, boolean>>({});
