import { atom } from "jotai";

import { fileBlobAtom, fileExistsAtom, fileStateAtom, storageAtom } from ".";
import { fileLockName, normalizePath } from "../../utils/OpfsStorage/utils";
import { ACTIVE_STATUSES } from "./consts";
import { patchState, removeBlob } from "./utils";
import type { TFileBlobAtom, TOpfsFileStatus } from "./types";

type TRefreshFileOptions = {
  fileName: string;
  folder?: string;
};

/** Adds or replaces one entry by path, keeping the array free of duplicates. */
function upsertBlob(prev: TFileBlobAtom[], entry: TFileBlobAtom): TFileBlobAtom[] {
  return prev.some((v) => v.lockKey === entry.lockKey)
    ? prev.map((v) => (v.lockKey === entry.lockKey ? entry : v))
    : [...prev, entry];
}

export const refreshFileAtom = atom(
  null,
  async (get, set, { fileName, folder }: TRefreshFileOptions) => {
    const storage = get(storageAtom);
    const resolvedFolder = normalizePath(folder ?? storage.directoryName);
    const key = fileLockName(resolvedFolder, fileName);

    const current = get(fileStateAtom)[key]?.status;
    if (current && ACTIVE_STATUSES.has(current)) return;

    try {
      // read() returns null when the file is missing and does not call fn,
      // so the missing-file case has to be handled from the return value.
      const result = await storage.read(
        fileName,
        async (file) => {
          set(fileBlobAtom, (prev) => upsertBlob(prev, { file, fileName, lockKey: key }));
          const next: TOpfsFileStatus = {
            status: "done",
            cancel: undefined,
            progress: undefined,
            error: undefined,
            errorMessage: undefined,
          };
          set(fileStateAtom, (prev) => patchState(prev, key, next));
        },
        { folder: resolvedFolder },
      );

      if (result === null) {
        set(fileBlobAtom, (prev) => removeBlob(prev, key));
        set(fileStateAtom, (prev) => patchState(prev, key, { status: "idle", cancel: undefined }));
      }
    } catch (error) {
      set(fileStateAtom, (prev) =>
        patchState(prev, key, {
          status: "failed",
          error,
          errorMessage: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  },
);

export const refreshFolderAtom = atom(null, async (get, set) => {
  const storage = get(storageAtom);
  const folder = storage.directoryName;

  const names = await storage.withEntries(
    async (entries) => {
      const found: string[] = [];
      for await (const name of entries) found.push(name);
      return found;
    },
    { folder },
  );

  if (names.length) {
    for (const name of names) {
      const exists = await storage.exists(name, folder);
      set(fileExistsAtom, (prev) => ({ ...prev, [name]: exists }));
    }
  } else {
    set(fileExistsAtom, {});
  }

  const present = new Set(names.map((name) => fileLockName(folder, name)));

  set(fileBlobAtom, (prev) => prev.filter((b) => present.has(b.lockKey)));
  set(fileStateAtom, (prev) => {
    return Object.fromEntries(
      Object.entries(prev).filter(
        ([key, state]) => present.has(key) || ACTIVE_STATUSES.has(state.status),
      ),
    );
  });

  for (const name of names) {
    await set(refreshFileAtom, { fileName: name });
  }
});

export const checkFileExistsAtom = atom(
  null,
  async (get, set, name: string, folder?: string): Promise<boolean> => {
    const storage = get(storageAtom);
    const exists = await storage.exists(name, folder);
    set(fileExistsAtom, (prev) => ({ ...prev, [name]: exists }));
    return exists;
  },
);
