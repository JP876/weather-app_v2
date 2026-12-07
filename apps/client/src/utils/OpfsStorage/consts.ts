import type { TActionStatus, TActionTrackerConfig } from "./types";

export const LOCK_PREFIX = "opfs:";
export const NAME_PATTERN = /^(?!\.{1,2}$)[A-Za-z0-9._-]{1,128}$/;
export const INVALID_CHARS = /[\\\0]/;

export const DEFAULT_CONFIG: Required<TActionTrackerConfig> = {
  visibleAfterFinish: 2_000,
  progressThrottleMs: 250,
};

export const ACTIVE_STATUSES: ReadonlySet<TActionStatus> = new Set<TActionStatus>([
  "queued",
  "running",
]);
export const TERMINAL_STATUSES: ReadonlySet<TActionStatus> = new Set<TActionStatus>([
  "done",
  "cancelled",
  "failed",
]);
