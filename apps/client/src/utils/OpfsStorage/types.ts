export type TOpfsData = ArrayBuffer | Uint8Array<ArrayBuffer> | Blob | ReadableStream<Uint8Array>;

type TOpfsMutationMap = {
  fileSaved: { folder: string; name: string };
  fileDeleted: { folder: string; name: string };
  folderCreated: { path: string };
  folderDeleted: { path: string };
  cleared: { folder: string };
  saveProgress: { folder: string; name: string; loaded: number; total?: number };
  readProgress: { folder: string; name: string; loaded: number; total?: number };
  saveCommitting: { folder: string; name: string };
};

export type TOpfsOperation = keyof TOpfsMutationMap;

export type TOpfsChange = {
  [K in TOpfsOperation]: { operation: K } & TOpfsMutationMap[K];
}[TOpfsOperation];

export type TOpfsEventMap = TOpfsMutationMap & {
  error: { operation: TOpfsOperation; error: unknown };
  change: TOpfsChange;
};

export type TOpfsEventName = keyof TOpfsEventMap;
export type TOpfsListener<K extends TOpfsEventName> = (payload: TOpfsEventMap[K]) => void;

export type TProgressCallback = (loaded: number, total?: number) => void;

export type TOpfsListenerRegistry = { [K in TOpfsEventName]: Set<TOpfsListener<K>> };

export type TSaveOptions = {
  folder?: string;
  totalBytes?: number;
  overwrite?: boolean;
  signal?: AbortSignal;
};
export type TLockStep = { lockName: string; mode: "exclusive" | "shared" };

export type TActionStatus = "queued" | "running" | "done" | "cancelled" | "failed";
export type TAction = {
  id: string;
  label: string;
  status: TActionStatus;
  queuedAt: number;
  progress?: { loaded: number; total?: number };
  cancel: () => void;
};

export type TLockManager = Pick<LockManager, "request">;

export type TDownloadOptions = {
  folder?: string;
  signal?: AbortSignal;
  maxRetries?: number; // default 3
  baseDelayMs?: number; // default 500
  overwrite?: boolean; // default true
  queueTimeoutMs?: number; // max time waiting for the lock
};

export type TDownloadProgress = (loaded: number, total?: number) => void;

export type TTrackerListener = (actions: readonly TAction[]) => void;
