import { withCatch } from "@weather-sphere/utils";
import type {
  TDownloadOptions,
  TDownloadProgress,
  TOpfsData,
  TOpfsEventMap,
  TOpfsEventName,
  TOpfsListener,
  TOpfsListenerRegistry,
  TSaveOptions,
  TTrackerListener,
} from "./types";
import {
  createListenerRegistry,
  fileLockName,
  guarded,
  isNotFound,
  isRetryable,
  normalizePath,
  sleep,
  toStream,
  withFileLock,
  withHierarchicalLock,
  withProgress,
} from "./utils";
import { NAME_PATTERN } from "./consts";
import { ActionTracker } from "./ActionTracker";
import { HttpError } from "./errors";

class OpfsStorage {
  readonly directoryName;
  private rootPromise: Promise<FileSystemDirectoryHandle> | null = null;
  private listeners: TOpfsListenerRegistry = createListenerRegistry();
  private readonly protectedFiles = new Set<string>();

  readonly tracker = new ActionTracker();

  constructor(directoryName: string) {
    this.directoryName = directoryName;
  }

  private emit<K extends TOpfsEventName>(event: K, payload: TOpfsEventMap[K]) {
    const listenerSet: Set<TOpfsListener<K>> | undefined = this.listeners[event];
    listenerSet?.forEach((listener) => {
      try {
        listener(payload);
      } catch (error) {
        console.error(`OpfsStorage listener for ${event} threw,`, error);
      }
    });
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

  protect(name: string, folder = this.directoryName) {
    this.protectedFiles.add(fileLockName(folder, name));
  }

  unprotect(name: string, folder = this.directoryName) {
    this.protectedFiles.delete(fileLockName(folder, name));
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
    folder: string,
    signal: AbortSignal,
    markProgress: TDownloadProgress,
    options: TDownloadOptions,
  ) {
    const maxRetries = options.maxRetries ?? 3;
    const baseDelayMs = options.baseDelayMs ?? 500;

    for (let attempt = 0; ; attempt++) {
      signal.throwIfAborted();
      try {
        return await this.fetchAndWrite(url, fileName, folder, signal, markProgress, options);
      } catch (error) {
        if (!isRetryable(error) || attempt >= maxRetries) throw error;

        // Exponential backoff with up to 20% jitter to avoid synchronized retries
        const delay = baseDelayMs * 2 ** attempt;
        const jitter = delay * 0.2 * Math.random();
        await sleep(delay + jitter, signal); // rejects immediately on abort
      }
    }
  }

  private async fetchAndWrite(
    url: string,
    fileName: string,
    folder: string,
    signal: AbortSignal,
    markProgress: TDownloadProgress,
    options: TDownloadOptions,
  ) {
    // No Range header: every attempt, including one after cancel, starts from zero
    const response = await fetch(url, { signal });
    if (!response.ok || !response.body) throw new HttpError(response.status);

    const contentLength = Number(response.headers.get("content-length"));
    const total = contentLength > 0 ? contentLength : undefined;

    // withProgress reports bytes as they pass through; the tracker throttles the output
    const stream = withProgress(response.body, total, markProgress);

    // Runs under the exclusive lock held by download(), so saveUnlocked skips locking
    return this.saveUnlocked(fileName, stream, {
      folder,
      overwrite: options.overwrite ?? true,
      signal,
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
      const tracked = withProgress(stream, total, (loaded, t) => {
        if (options?.signal) options.signal.throwIfAborted();
        this.emit("saveProgress", { folder, name: fileName, loaded, total: t });
      });

      await tracked.pipeTo(writable, { preventClose: true, signal: options?.signal });

      this.emit("saveCommitting", { folder, name: fileName });
      await writable.close();
    } catch (error) {
      await writable.abort().catch(() => {});
      this.emit("error", { operation: "fileSaved", error });
      throw error;
    }

    const file = await handle.getFile();

    this.emit("fileSaved", { folder, name: fileName });
    this.emit("change", { operation: "fileSaved", folder, name: fileName });

    return file;
  }

  async save(name: string, data: TOpfsData, options: TSaveOptions = {}) {
    const folder = options?.folder || this.directoryName;
    if (this.protectedFiles.has(fileLockName(folder, name))) {
      throw new Error(`File is protected: ${name}`);
    }
    return this.tracker.run(
      `Saving ${name}`,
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
      `download ${folder}/${fileName}`,
      (signal, markRunning, markProgress) =>
        withHierarchicalLock(
          () => {
            markRunning();
            return this.downloadWithRetry(url, fileName, folder, signal, markProgress, options);
          },
          { folder, fileName, mode: "exclusive", signal },
        ),
      { queueTimeoutMs: options.queueTimeoutMs },
    );
  }

  async readStreamUnlocked<T>(
    name: string,
    fn: (stream: ReadableStream<Uint8Array>, file: File) => Promise<T>,
    options?: { folder?: string },
  ): Promise<T | null> {
    const folder = options?.folder || this.directoryName;
    const handle = await this.findFileHandle(name, folder);
    if (!handle) return null;

    const file = await handle.getFile();
    const tracked = withProgress(file.stream(), file.size, (loaded, total) =>
      this.emit("readProgress", { folder, name, loaded, total }),
    );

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

  async readUnlocked<T>(
    name: string,
    folder: string = this.directoryName,
    fn: (file: File) => Promise<T>,
  ): Promise<T | null> {
    const handle = await this.findFileHandle(name, folder);
    if (!handle) return null;

    const file = await handle.getFile();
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
    const folder = options?.folder || this.directoryName;
    return withFileLock(() => this.readUnlocked(name, folder, fn), {
      mode: "shared",
      folder,
      fileName: name,
    });
  }

  async exists(name: string, folder: string = this.directoryName): Promise<boolean> {
    return (await this.findFileHandle(name, folder)) !== null;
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

  async clear(folder: string = this.directoryName) {
    const [error, directory] = await withCatch(this.resolveDirectory(folder, { create: false }));

    if (error !== null) {
      if (isNotFound(error)) return;
      this.emit("error", { operation: "cleared", error });
      throw error;
    }
    for await (const name of directory.keys()) {
      await directory.removeEntry(name, { recursive: true });
    }

    this.emit("cleared", { folder });
    this.emit("change", { operation: "cleared", folder });
  }

  async createFolder(path: string): Promise<void> {
    if (this.splitPath(path).length === 0) {
      throw new TypeError("Folder path must not be empty");
    }

    const [error] = await withCatch(this.resolveDirectory(path, { create: true }));
    if (error !== null) {
      this.emit("error", { operation: "folderCreated", error });
      throw new Error("Failed folder creation");
    }

    this.emit("folderCreated", { path });
    this.emit("change", { operation: "folderCreated", path });
  }

  async deleteFolder(path: string): Promise<boolean> {
    const segments = this.splitPath(path);
    if (segments.length === 0) {
      throw new TypeError("Refusing to delete the model root; use clear() instead");
    }

    const name = segments[segments.length - 1];
    const parentPath = segments.slice(0, -1).join("/");

    try {
      const parent = await this.resolveDirectory(parentPath, { create: false });
      await parent.removeEntry(name, { recursive: true });
    } catch (error) {
      if (isNotFound(error)) return false;
      throw error;
    }

    this.emit("folderDeleted", { path });
    this.emit("change", { operation: "folderDeleted", path });
    return true;
  }

  async deleteFileUnlocked(name: string, folder: string = this.directoryName): Promise<boolean> {
    try {
      const directory = await this.resolveDirectory(folder, { create: false });
      await directory.removeEntry(this.validateName(name));
    } catch (error) {
      if (isNotFound(error)) return false;
      this.emit("error", { operation: "fileDeleted", error });
      throw error;
    }

    this.emit("fileDeleted", { folder, name });
    this.emit("change", { operation: "fileDeleted", folder, name });
    return true;
  }

  async deleteFile(name: string, folder: string = this.directoryName) {
    if (this.protectedFiles.has(fileLockName(folder, name))) {
      throw new Error(`File is protected: ${name}`);
    }
    return withFileLock(async () => this.deleteFileUnlocked(name, folder), {
      folder,
      fileName: name,
    });
  }

  subscribeActions(listener: TTrackerListener) {
    return this.tracker.subscribe(listener);
  }

  on<K extends TOpfsEventName>(event: K, listener: TOpfsListener<K>) {
    this.listeners[event].add(listener);
    return () => this.off(event, listener);
  }

  off<K extends TOpfsEventName>(event: K, listener: TOpfsListener<K>) {
    this.listeners[event].delete(listener);
  }
}

export default OpfsStorage;
