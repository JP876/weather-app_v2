export type TOpfsData = ArrayBuffer | Uint8Array<ArrayBuffer> | Blob | ReadableStream<Uint8Array>;

export type TSaveOptions = {
  folder?: string;
  totalBytes?: number;
  overwrite?: boolean;
  signal?: AbortSignal;
};
export type TLockStep = { lockName: string; mode: "exclusive" | "shared" };

export type TActionStatus = "queued" | "running" | "done" | "cancelled" | "failed";
export type TActionOperation = "save" | "download" | "clearFolder" | "deleteFolder" | "deleteFile";

export type TAction = {
  id: string;
  label: string;
  operation: TActionOperation;
  status: TActionStatus;
  queuedAt: number;
  progress?: { loaded: number; total?: number };
  cancel: () => void;
};
export type TActionFilter = {
  id?: string;
  label?: string;
  operation?: TActionOperation | readonly TActionOperation[];
  /** Applies when `operation` is set. Default: true. */
  includeFinished?: boolean;
};

export type TActionTrackerConfig = {
  visibleAfterFinish?: number;
  progressThrottleMs?: number;
};

export type TSubscription = {
  listener: TTrackerListener;
  filter?: TActionFilter;
  /** Ids of finished actions already delivered to this subscriber. */
  reportedFinished: Set<string>;
};

export type TRunOptions = {
  queueTimeoutMs?: number;
  onCreated?: (id: string) => void;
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
