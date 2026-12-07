import { sleep, toStream, withCatch, withProgress } from "@weather-sphere/utils";
import type {
  TActionFilter,
  TDownloadOptions,
  TDownloadProgress,
  TOpfsData,
  TRunOptions,
  TSaveOptions,
  TTrackerListener,
} from "./types";
import {
  ancestorLockNames,
  assertFileName,
  fileLockName,
  guarded,
  isNotFound,
  isRetryable,
  normalizePath,
  withFileLock,
  withHierarchicalLock,
} from "./utils";
import { NAME_PATTERN } from "./consts";
import { ActionTracker } from "./ActionTracker";
import { HttpError } from "./errors";

class OpfsStorage {
  readonly directoryName;
  private rootPromise: Promise<FileSystemDirectoryHandle> | null = null;

  readonly tracker = new ActionTracker();

  constructor(directoryName: string) {
    this.directoryName = directoryName;
  }

  private async getRoot() {
    if (this.rootPromise === null) {
      const promise = navigator.storage.getDirectory().catch((error: unknown) => {
        // Clear the cache only if it still holds this failed promise.
        // This prevents a late failure from wiping out a newer attempt.
        if (this.rootPromise === promise) {
          this.rootPromise = null;
        }
        throw error;
      });
      this.rootPromise = promise;
    }
    return this.rootPromise;
  }

  private validateName(name: string): string {
    if (name === "." || name === ".." || !NAME_PATTERN.test(name)) {
      throw new TypeError(`Invalid path: "${name}"`);
    }
    return name;
  }

  private async findFileHandle(
    name: string,
    folder: string = this.directoryName,
    options?: FileSystemGetFileOptions,
  ) {
    try {
      const directory = await this.resolveDirectory(folder, { create: false });
      return await directory.getFileHandle(this.validateName(name), options);
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  private splitPath(path: string) {
    const segments = path.split("/").filter(Boolean);
    segments.forEach((segement) => this.validateName(segement));
    return segments;
  }

  private async resolveDirectory(
    folder: string = this.directoryName,
    options?: FileSystemGetDirectoryOptions,
  ): Promise<FileSystemDirectoryHandle> {
    let directory = await this.getRoot();
    for (const segment of this.splitPath(folder)) {
      directory = await directory.getDirectoryHandle(segment, options);
    }
    return directory;
  }

  private async downloadWithRetry(
    url: string,
    fileName: string,
    markProgress: TDownloadProgress,
    options: Omit<TDownloadOptions, "signal"> & { signal: AbortSignal },
  ) {
    const maxRetries = options.maxRetries ?? 3;
    const baseDelayMs = options.baseDelayMs ?? 500;

    for (let attempt = 0; ; attempt++) {
      options.signal.throwIfAborted();

      try {
        return await this.fetchAndWrite(url, fileName, markProgress, options);
      } catch (error) {
        if (!isRetryable(error) || attempt >= maxRetries || options.signal.aborted) throw error;

        // Exponential backoff with up to 20% jitter to avoid synchronized retries
        const delay = baseDelayMs * 2 ** attempt;
        const jitter = delay * 0.2 * Math.random();
        await sleep(delay + jitter, options.signal); // rejects immediately on abort
      }
    }
  }

  private async fetchAndWrite(
    url: string,
    fileName: string,
    markProgress: TDownloadProgress,
    options: Omit<TDownloadOptions, "signal"> & { signal: AbortSignal },
  ) {
    // No Range header: every attempt, including one after cancel, starts from zero
    const response = await fetch(url, { signal: options.signal });
    if (!response.ok || !response.body) throw new HttpError(response.status);

    const contentLength = Number(response.headers.get("content-length"));
    const total = contentLength > 0 ? contentLength : undefined;

    // withProgress reports bytes as they pass through; the tracker throttles the output
    const stream = withProgress(response.body, total, markProgress);

    // Runs under the exclusive lock held by download(), so saveUnlocked skips locking
    return this.saveUnlocked(fileName, stream, {
      folder: options.folder,
      overwrite: options.overwrite ?? true,
      signal: options.signal,
    });
  }

  private async saveUnlocked(name: string, data: TOpfsData, options: TSaveOptions = {}) {
    const folder = options?.folder || this.directoryName;
    const fileName = this.validateName(name);
    const overwrite = options?.overwrite ?? true;

    if (!overwrite && (await this.exists(fileName, folder))) {
      throw new Error(`File already exists: ${folder}/${fileName}`);
    }

    const directory = await this.resolveDirectory(folder, { create: true });
    const handle = await directory.getFileHandle(fileName, { create: true });
    // createWritable writes to a temporary swap file.
    // The target is replaced only on close(), so a failed write never leaves a partial model.
    const writable = await handle.createWritable();

    try {
      const { stream, total } = toStream(data);
      const tracked = withProgress(stream, total, () => {
        if (options?.signal) options.signal.throwIfAborted();
      });

      await tracked.pipeTo(writable, { preventClose: true, signal: options?.signal });
      await writable.close();
    } catch (error) {
      await writable.abort().catch(() => {});
      throw error;
    }

    const file = await handle.getFile();
    return file;
  }

  async save(name: string, data: TOpfsData, options: TSaveOptions = {}) {
    const folder = options?.folder || this.directoryName;

    return this.tracker.run(
      fileLockName(folder, name),
      "save",
      (signal, markRunning) => {
        return withHierarchicalLock(
          async () => {
            markRunning();
            signal.throwIfAborted();
            return this.saveUnlocked(name, data, options);
          },
          { signal, folder, fileName: name, mode: "exclusive" },
        );
      },
      { queueTimeoutMs: 10_000 },
    );
  }

  async download(name: string, url: string, options: TDownloadOptions = {}) {
    const folder = normalizePath(options.folder ?? this.directoryName);
    const fileName = this.validateName(name);

    return this.tracker.run(
      fileLockName(folder, fileName),
      "download",
      (signal, markRunning, markProgress) =>
        withHierarchicalLock(
          (taskSignal) => {
            taskSignal.throwIfAborted();
            markRunning();
            return this.downloadWithRetry(url, fileName, markProgress, { ...options, signal });
          },
          { folder, fileName, mode: "exclusive", signal },
        ),
      { queueTimeoutMs: options.queueTimeoutMs },
    );
  }

  private async readStreamUnlocked<T>(
    name: string,
    fn: (stream: ReadableStream<Uint8Array>, file: File) => Promise<T>,
    options?: { folder?: string },
  ): Promise<T | null> {
    const folder = options?.folder || this.directoryName;
    const handle = await this.findFileHandle(name, folder);
    if (!handle) return null;

    const file = await handle.getFile();
    const tracked = withProgress(file.stream(), file.size);

    return await fn(tracked, file);
  }

  async readStream<T>(
    name: string,
    fn: (stream: ReadableStream<Uint8Array>, file: File) => Promise<T>,
    options?: { folder?: string },
  ) {
    const folder = options?.folder || this.directoryName;
    return withFileLock(async () => this.readStreamUnlocked(name, fn, options), {
      mode: "shared",
      folder,
      fileName: name,
    });
  }

  private async readUnlocked<T>(
    name: string,
    fn: (file: File) => Promise<T>,
    options?: { folder?: string },
  ): Promise<T | null> {
    const handle = await this.findFileHandle(name, options?.folder);
    if (!handle) return null;

    // Only getFile() can fail with NotFoundError here, if the file is
    // deleted after the lookup. Errors thrown by fn must propagate.
    let file: File;
    try {
      file = await handle.getFile();
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
    return fn(file);
  }

  /**
   * Runs `fn` with the file while holding a shared lock.
   * Read everything you need inside `fn`, such as `await file.arrayBuffer()`.
   * Do not keep the `File` after `fn` returns, since a later save can make it unreadable.
   */
  async read<T>(
    name: string,
    fn: (file: File) => Promise<T>,
    options?: { folder?: string },
  ): Promise<T | null> {
    const folder = normalizePath(options?.folder ?? this.directoryName);
    return withFileLock(() => this.readUnlocked(name, fn, { folder }), {
      mode: "shared",
      folder,
      fileName: name,
    });
  }

  async exists(name: string, folder: string = this.directoryName): Promise<boolean> {
    const folderPath = normalizePath(folder);
    assertFileName(name);

    return withFileLock(
      async () => {
        try {
          const directory = await this.resolveDirectory(folderPath, { create: false });
          const fileHandle = await directory.getFileHandle(name, { create: false });

          const file = await fileHandle.getFile();
          return !!file.size;
        } catch (error) {
          if (isNotFound(error)) return false;
          throw error;
        }
      },
      { folder: folderPath, fileName: name, mode: "shared" },
    );
  }

  async list(folder: string = this.directoryName): Promise<string[]> {
    const directory = await this.resolveDirectory(folder, { create: false });
    const names: string[] = [];
    for await (const name of directory.keys()) {
      names.push(name);
    }
    return names.sort();
  }

  async withEntries<T>(
    fn: (names: AsyncIterable<string>) => Promise<T>,
    options: { folder?: string; signal?: AbortSignal } = {},
  ): Promise<T> {
    const folder = normalizePath(options.folder ?? this.directoryName);
    const { signal } = options;

    return withHierarchicalLock(
      async () => {
        const directory = await this.resolveDirectory(folder, { create: false }).catch((error) => {
          if (isNotFound(error)) return null;
          throw error;
        });
        // A missing folder is an empty listing, not an error
        if (!directory) return fn((async function* () {})());
        return fn(guarded(directory.keys(), signal));
      },
      { signal: options.signal, folder, mode: "shared" },
    );
  }

  /**
   * Reads every file in a folder, passing each File and its name to `fn`.
   * Returns the results for files that still exist when they are read.
   */
  async readAll<T>(
    fn: (file: File, name: string) => Promise<T>,
    options?: { folder?: string; signal?: AbortSignal },
  ): Promise<T[]> {
    const folder = normalizePath(options?.folder ?? this.directoryName);

    // Step 1: collect file names while holding a shared lock on the folder.
    // The lock is released when the callback returns, so names never leak out.
    const names = await this.withEntries(
      async (entries) => {
        const collected: string[] = [];
        for await (const name of entries) collected.push(name);
        return collected;
      },
      { folder, signal: options?.signal },
    );

    // Step 2: read each file with its own shared file lock.
    // A file may be deleted after listing, so read() can return null.
    const results: T[] = [];
    for (const name of names) {
      options?.signal?.throwIfAborted();
      const value = await this.read(name, (file) => fn(file, name), { folder });
      if (value !== null) results.push(value);
    }
    return results;
  }

  async clearFolder(
    folder: string = this.directoryName,
    options: { queueTimeoutMs?: number } = {},
  ) {
    const normalized = normalizePath(folder);

    return this.tracker.run(
      normalized,
      "clearFolder",
      (signal, markRunning) =>
        withHierarchicalLock(
          async (taskSignal) => {
            taskSignal.throwIfAborted();
            markRunning();

            const [error, directory] = await withCatch(
              this.resolveDirectory(normalized, { create: false }),
            );
            if (error !== null) {
              if (isNotFound(error)) return;
              throw error;
            }

            // Collect names first so we don't modify the directory while iterating it.
            const names: string[] = [];
            for await (const name of directory.keys()) names.push(name);

            for (const name of names) {
              taskSignal.throwIfAborted();
              await directory.removeEntry(name, { recursive: true });
            }
          },
          { folder: normalized, mode: "exclusive", signal },
        ),
      { queueTimeoutMs: options.queueTimeoutMs },
    );
  }

  async createFolder(path: string): Promise<void> {
    if (this.splitPath(path).length === 0) {
      throw new TypeError("Folder path must not be empty");
    }
    const [error] = await withCatch(this.resolveDirectory(path, { create: true }));
    if (error !== null) {
      throw new Error("Failed folder creation");
    }
  }

  async deleteFolder(path: string, options: TRunOptions = {}): Promise<boolean> {
    const folderPath = normalizePath(path);
    if (folderPath === "") {
      throw new TypeError("Refusing to delete the model root; use clear() instead");
    }

    const segments = folderPath.split("/");
    const name = segments[segments.length - 1];
    const parentPath = segments.slice(0, -1).join("/");
    const label = ancestorLockNames(folderPath).at(-1)!;

    return this.tracker.run(
      label,
      "deleteFolder",
      (signal, markRunning) =>
        withHierarchicalLock(
          async (lockSignal) => {
            markRunning();
            lockSignal.throwIfAborted();

            try {
              const parent = await this.resolveDirectory(parentPath, { create: false });
              lockSignal.throwIfAborted();
              await parent.removeEntry(name, { recursive: true });
            } catch (error) {
              if (isNotFound(error)) return false;
              throw error;
            }
            return true;
          },
          { folder: folderPath, mode: "exclusive", signal },
        ),
      options,
    );
  }

  private async deleteFileUnlocked(
    name: string,
    folder: string = this.directoryName,
  ): Promise<boolean> {
    try {
      const directory = await this.resolveDirectory(folder, { create: false });
      await directory.removeEntry(this.validateName(name));
    } catch (error) {
      if (isNotFound(error)) return false;
      throw error;
    }
    return true;
  }

  async deleteFile(name: string, folder: string = this.directoryName, options: TRunOptions = {}) {
    const folderPath = normalizePath(folder);
    assertFileName(name);

    return this.tracker.run(
      fileLockName(folderPath, name),
      "deleteFile",
      (signal, markRunning) =>
        withFileLock(
          async () => {
            markRunning();
            signal.throwIfAborted();
            return this.deleteFileUnlocked(name, folderPath);
          },
          { folder: folderPath, fileName: name, mode: "exclusive", signal },
        ),
      options,
    );
  }

  subscribeActions(listener: TTrackerListener, filter?: TActionFilter) {
    return this.tracker.subscribe(listener, filter);
  }

  cancelAction(id: string): boolean {
    return this.tracker.cancelAction(id);
  }
}

export default OpfsStorage;
