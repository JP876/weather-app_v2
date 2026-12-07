import { atom } from "jotai";

import { fileBlobAtom, fileExistsAtom, fileStateAtom, storageAtom } from ".";
import { fileLockName } from "../../utils/OpfsStorage/utils";
import { ACTIVE_STATUSES } from "./consts";
import { patchState, removeBlob } from "./utils";

type TRefreshFileOptions = {
  fileName: string;
  folder?: string;
};

export const refreshFileAtom = atom(
  null,
  async (get, set, { fileName, folder }: TRefreshFileOptions) => {
    const storage = get(storageAtom);
    const key = fileLockName(folder || storage.directoryName, fileName);

    const current = get(fileStateAtom)[key]?.status;
    if (current && ACTIVE_STATUSES.has(current)) return;

    try {
      const file = await storage.read(fileName, async (f) => f);
      if (file) {
        set(fileBlobAtom, (prev) => ({ ...prev, [key]: file }));
        set(fileStateAtom, (prev) =>
          patchState(prev, key, {
            status: "done",
            cancel: undefined,
            progress: undefined,
            error: undefined,
            errorMessage: undefined,
          }),
        );
      } else {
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

  set(fileBlobAtom, (prev) => {
    return Object.fromEntries(Object.entries(prev).filter(([key]) => present.has(key)));
  });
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
