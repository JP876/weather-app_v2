import { sleep } from "@weather-sphere/utils";
import { INVALID_CHARS, LOCK_PREFIX, NAME_PATTERN } from "./consts";
import { HttpError } from "./errors";
import type { TLockStep } from "./types";

export const isNotFound = (error: unknown) => {
  return error instanceof DOMException && error.name === "NotFoundError";
};

export function isOpfsSupported() {
  return typeof navigator !== "undefined" && typeof navigator.storage?.getDirectory === "function";
}

/**
 * Converts a path into a canonical form so that equivalent paths
 * produce the same string. Used to build lock keys.
 * "a//b/"   -> "a/b"
 * "/a/./b"  -> "a/b"
 * "a/../b"  -> throws
 */
export function normalizePath(path: string): string {
  // Accept "opfs:models" as well as "models". The prefix belongs to lock names only.
  const withoutPrefix = path.replace(/^opfs:/, "");

  if (INVALID_CHARS.test(withoutPrefix)) {
    throw new TypeError(`Invalid character in path: "${path}"`);
  }

  const segments: string[] = [];
  for (const segment of withoutPrefix.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      throw new TypeError(`Path traversal is not allowed: "${path}"`);
    }
    segments.push(segment);
  }
  return segments.join("/");
}

export function segmentsOf(path: string): string[] {
  const normalized = normalizePath(path);
  return normalized === "" ? [] : normalized.split("/");
}

/** A file name must be exactly one path segment. */
export function assertFileName(name: string): void {
  if (!NAME_PATTERN.test(name)) {
    throw new TypeError(`Invalid file name: "${name}"`);
  }
}

/** Builds a stable, origin-wide lock name for one file. */
export function fileLockName(folder: string, name: string): string {
  assertFileName(name);
  return LOCK_PREFIX + [...segmentsOf(folder), name].join("/");
}

type TWithFileLockOptions = LockOptions & {
  folder: string;
  fileName: string;
};

export async function withFileLock<T>(
  task: (lock: Lock | null) => Promise<T>,
  options: TWithFileLockOptions,
  locks: LockManager = navigator.locks,
): Promise<T> {
  const { mode = "exclusive", ifAvailable, steal, folder, fileName, signal } = options;
  // The Web Locks spec rejects these combinations, so fail early with a clear message.
  if (mode !== "shared" && mode !== "exclusive") {
    throw new DOMException(`Invalid lock mode: "${String(mode)}"`);
  }
  if (steal && mode === "shared") {
    throw new DOMException("steal requires exclusive mode");
  }
  if (steal && ifAvailable) {
    throw new DOMException("steal and ifAvailable cannot be used together");
  }
  if (ifAvailable && signal) {
    throw new DOMException("signal and ifAvailable cannot be used together");
  }

  const name = fileLockName(folder, fileName);
  return locks.request(name, { mode, ifAvailable, steal, signal }, task);
}

/**
 * "models/llm" -> ["opfs:models", "opfs:models/llm"]
 * Returned top-down, so callers always acquire in the same order.
 */
export function ancestorLockNames(folderPath: string): string[] {
  const segments = segmentsOf(folderPath);
  const prefixes = segments.map((_, i) => {
    return segments.slice(0, i + 1).join("/");
  });
  return [LOCK_PREFIX, ...prefixes.map((p) => LOCK_PREFIX + p)];
}

/**
 * name === null  -> folder-level operation (clear, deleteFolder, createFolder)
 * name !== null  -> file-level operation (save, read, deleteFile)
 * mode is the lock mode on the target: "exclusive" for writes, "shared" for reads.
 */
type TWithHierarchicalLockInfo = {
  folder: string;
  mode: "exclusive" | "shared";
  fileName?: string;
  signal?: AbortSignal;
};

export async function withHierarchicalLock<T>(
  task: (signal: AbortSignal) => Promise<T>,
  info: TWithHierarchicalLockInfo,
): Promise<T> {
  const { folder, fileName, mode, signal } = info;
  const ancestors = ancestorLockNames(folder);
  // Every ancestor is shared. For folder-level operations, the last
  // entry is the target folder itself, so it takes the requested mode.
  const steps: TLockStep[] = ancestors.map((lockName, index) => ({
    lockName,
    mode: fileName === undefined && index === ancestors.length - 1 ? mode : "shared",
  }));
  // File-level operations finish with a lock on the file itself.
  if (fileName) {
    steps.push({ lockName: fileLockName(folder, fileName), mode });
  }
  // Used when the caller passes no signal, so task always receives a real AbortSignal.
  const taskSignal = signal ?? new AbortController().signal;
  // Take each lock in order. Each callback returns the next request,
  // so the outer lock is held until the inner work finishes.
  const runStep = (index: number): Promise<T> => {
    if (index === steps.length) return task(taskSignal);
    const step = steps[index];
    return navigator.locks.request(step.lockName, { mode: step.mode, signal }, () =>
      runStep(index + 1),
    );
  };
  return runStep(0);
}

type TWaitForLockOptions = {
  timeoutMs?: number;
  intervalMs?: number;
  signal?: AbortSignal;
  locks?: LockManager;
};

export async function waitForLock(
  name: string,
  where: "held" | "pending",
  options: TWaitForLockOptions = {},
): Promise<void> {
  const { timeoutMs = 2000, intervalMs = 10, signal, locks = navigator.locks } = options;
  const deadline = Date.now() + timeoutMs;

  while (true) {
    signal?.throwIfAborted();

    const snapshot = await locks.query();
    const list = where === "held" ? (snapshot.held ?? []) : (snapshot.pending ?? []);
    if (list.some((lock) => lock.name === name)) return;

    if (Date.now() >= deadline) {
      throw new Error(`Lock "${name}" never became ${where} within ${timeoutMs} ms`);
    }
    await sleep(intervalMs, signal);
  }
}

// Waits until exactly `count` entries with this name are held.
// Exact match, not >=, so a leaked extra holder fails the wait instead of passing.
export async function waitForHeldCount(name: string, count: number) {
  for (let i = 0; i < 200; i++) {
    const snapshot = await navigator.locks.query();
    const held = (snapshot.held ?? []).filter((l) => l.name === name);
    if (held.length === count) return;
    await sleep(10);
  }
  throw new Error(`Lock "${name}" never reached ${count} held`);
}

/**
 * Re-yields items from a source, checking for cancellation before each one.
 * Without the check, a cancelled read could keep yielding until the folder ends.
 */
export async function* guarded(
  keys: AsyncIterable<string>,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  for await (const key of keys) {
    signal?.throwIfAborted();
    yield key;
  }
}

export function isRetryable(error: unknown): boolean {
  if (error instanceof DOMException && error.name === "AbortError") return false;
  if (error instanceof HttpError) return error.status >= 500 || error.status === 429;
  // fetch network failures surface as TypeError
  return error instanceof TypeError;
}

/**
 * Returns true if a lock for this file is currently granted in any tab.
 * The result is a snapshot: the lock may be released right after this returns.
 */
export async function isFileLockHeld(
  folder: string,
  fileName: string,
  mode?: "shared" | "exclusive",
  locks: LockManager = navigator.locks,
): Promise<boolean> {
  const name = fileLockName(folder, fileName);
  const { held = [] } = await locks.query();
  return held.some((lock) => lock.name === name && (mode === undefined || lock.mode === mode));
}
