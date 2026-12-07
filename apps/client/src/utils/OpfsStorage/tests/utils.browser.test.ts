import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fileLockName,
  waitForHeldCount,
  waitForLock,
  withFileLock,
  withHierarchicalLock,
} from "../utils";
import { LOCK_PREFIX } from "../consts";
import { sleep } from "@weather-sphere/utils";

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

describe("withHierarchicalLock", () => {
  // Test relies on the lock hierarchy. The read holds a shared lock on opfs:models/llm,
  // and the clear needs an exclusive lock on that same name, so the browser queues it until the read releases.
  it("delays a folder-level exclusive task until a file read in that folder finishes", async () => {
    const events: string[] = [];
    // The gate lets the test decide exactly when the read completes
    let releaseRead!: () => void;
    const readGate = new Promise<void>((resolve) => (releaseRead = resolve));
    // Shared lock on ancestors plus shared lock on the file
    const read = withHierarchicalLock(
      async () => {
        events.push("read:start");
        await readGate;
        events.push("read:end");
      },
      { folder: "models/llm", fileName: "weights.bin", mode: "shared" },
    );
    // Give the read time to acquire its locks
    await waitForLock(`${LOCK_PREFIX}models/llm/weights.bin`, "held");
    // Exclusive lock on the folder itself, which conflicts with the shared lock held by the read
    const clear = withHierarchicalLock(
      async () => {
        events.push("clear");
      },
      { folder: "models/llm", mode: "exclusive" },
    );

    await waitForLock(`${LOCK_PREFIX}models/llm`, "pending");
    // The clear must still be waiting
    expect(events).toEqual(["read:start"]);

    releaseRead();
    await Promise.all([read, clear]);

    expect(events).toEqual(["read:start", "read:end", "clear"]);
  });
  // Test shows that shared locks don't block each other.
  // Both reads take shared locks on opfs:models, so both start immediately.
  it("lets two file reads in the same folder run at the same time", async () => {
    const events: string[] = [];

    let releaseBoth!: () => void;
    const gate = new Promise<void>((resolve) => (releaseBoth = resolve));

    const readA = withHierarchicalLock(
      async () => {
        events.push("a:start");
        await gate;
        events.push("a:end");
      },
      { folder: "models", fileName: "a.bin", mode: "shared" },
    );

    const readB = withHierarchicalLock(
      async () => {
        events.push("b:start");
        await gate;
        events.push("b:end");
      },
      { folder: "models", fileName: "b.bin", mode: "shared" },
    );

    await sleep(50);
    // Both reads should have started while neither has finished
    expect(events.filter((e) => e.endsWith(":start"))).toHaveLength(2);

    releaseBoth();
    await Promise.all([readA, readB]);
  });
});

describe("withFileLock (real Web Locks)", () => {
  it("serializes exclusive tasks on the same file", async () => {
    const order: string[] = [];
    const name = { folder: "test-" + crypto.randomUUID(), fileName: "f" };

    const first = withFileLock(async () => {
      order.push("first:start");
      await new Promise((r) => setTimeout(r, 50));
      order.push("first:end");
    }, name);

    const second = withFileLock(async () => {
      order.push("second:start");
    }, name);

    await Promise.all([first, second]);
    expect(order).toEqual(["first:start", "first:end", "second:start"]);
  });
});

describe("withFileLock", () => {
  const request = vi.fn(
    (_name: string, _options: LockOptions, callback: (lock: Lock | null) => unknown) =>
      callback(null),
  );

  it("defaults to an exclusive lock", async () => {
    const folder = `t-${crypto.randomUUID()}`;
    const mode = await withFileLock(async (lock) => lock?.mode, { folder, fileName: "f" });
    expect(mode).toBe("exclusive");
  });

  it("rejects a queued request when its signal aborts", async () => {
    const folder = `t-${crypto.randomUUID()}`;
    const name = `opfs:${folder}/f`;
    const release = deferred();
    const holder = withFileLock(async () => release.promise, { folder, fileName: "f" });
    await waitForLock(name, "held");

    const controller = new AbortController();
    const queued = withFileLock(async () => "ran", {
      folder,
      fileName: "f",
      signal: controller.signal,
    });
    // Requires waitForLock to support "pending" (queued requests), not only "held"
    await waitForLock(name, "pending");
    controller.abort();

    const error = await queued.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DOMException);
    expect((error as DOMException).name).toBe("AbortError");

    release.resolve();
    await holder;
  });

  it("rejects steal with shared mode without requesting a lock", async () => {
    await expect(
      withFileLock(async () => null, { folder: "d", fileName: "f", mode: "shared", steal: true }),
    ).rejects.toThrow(DOMException);
    expect(request).not.toHaveBeenCalled();
  });

  it("rejects steal combined with ifAvailable", async () => {
    await expect(
      withFileLock(async () => null, {
        folder: "d",
        fileName: "f",
        steal: true,
        ifAvailable: true,
      }),
    ).rejects.toThrow(DOMException);
    expect(request).not.toHaveBeenCalled();
  });

  it("rejects an unknown mode", async () => {
    await expect(
      withFileLock(async () => null, { folder: "d", fileName: "f", mode: "read" as LockMode }),
    ).rejects.toThrow(DOMException);
    expect(request).not.toHaveBeenCalled();
  });

  it("rejects an invalid file name before requesting a lock", async () => {
    await expect(withFileLock(async () => null, { folder: "d", fileName: "a/b" })).rejects.toThrow(
      TypeError,
    );
    expect(request).not.toHaveBeenCalled();
  });

  it("holds two shared locks at once and blocks exclusive until both release", async () => {
    const folder = `t-${crypto.randomUUID()}`;
    const name = `opfs:${folder}/f`;

    const releaseA = deferred();
    const releaseB = deferred();

    let sharedA: Promise<unknown> | undefined;
    let sharedB: Promise<unknown> | undefined;
    let exclusive: Promise<unknown> | undefined;

    try {
      sharedA = withFileLock(async () => releaseA.promise, {
        folder,
        fileName: "f",
        mode: "shared",
      });
      sharedB = withFileLock(async () => releaseB.promise, {
        folder,
        fileName: "f",
        mode: "shared",
      });
      // Both shared requests must be granted together, not one after the other.
      await waitForHeldCount(name, 2);
      // Queue the exclusive request only after both shared locks are held,
      // so it is guaranteed to queue behind them.
      exclusive = withFileLock(async (lock) => lock?.mode, { folder, fileName: "f" });
      await waitForLock(name, "pending");

      // Exclusive must still be waiting: the two shared holders are untouched.
      const snapshot = await navigator.locks.query();
      expect((snapshot.held ?? []).filter((l) => l.name === name)).toHaveLength(2);

      // Release one shared holder. Exclusive must still wait for the second.
      releaseA.resolve();
      await sharedA;
      await waitForHeldCount(name, 1);

      releaseB.resolve();
      await sharedB;

      // With both shared holders gone, exclusive runs and reports its mode.
      expect(await exclusive).toBe("exclusive");
      // Nothing should still hold this name once the task has returned.
      const after = await navigator.locks.query();
      expect((after.held ?? []).filter((l) => l.name === name)).toHaveLength(0);
    } finally {
      // Runs on failure too, so no held locks leak into later tests.
      releaseA.resolve();
      releaseB.resolve();
      await Promise.allSettled([sharedA, sharedB, exclusive].filter(Boolean));
    }
  });
});

describe("withFileLock: ifAvailable", () => {
  it("grants the lock when it is free", async () => {
    const folder = `t-${crypto.randomUUID()}`;
    const result = await withFileLock(async (lock) => lock !== null, {
      folder,
      fileName: "f",
      ifAvailable: true,
    });
    expect(result).toBe(true);
  });

  it("passes null when another request holds the lock", async () => {
    const folder = `t-${crypto.randomUUID()}`;
    const release = deferred();
    const holder = withFileLock(async () => release.promise, { folder, fileName: "f" });

    // Let the holder's request reach the lock manager before probing
    await waitForLock(`opfs:${folder}/f`, "held");

    const result = await withFileLock(async (lock) => lock, {
      folder,
      fileName: "f",
      ifAvailable: true,
    });
    expect(result).toBeNull();

    release.resolve();
    await holder;
  });
});

describe("withFileLock: steal", () => {
  it("takes the lock from a holder that is still running", async () => {
    const folder = `t-${crypto.randomUUID()}`;
    const release = deferred();
    const holder = withFileLock(async () => release.promise, { folder, fileName: "f" }).catch(
      (e: unknown) => e,
    );

    await waitForLock(`opfs:${folder}/f`, "held");

    const stolen = await withFileLock(async (lock) => lock?.mode, {
      folder,
      fileName: "f",
      steal: true,
    });
    expect(stolen).toBe("exclusive");

    const holderResult = await holder;
    expect(holderResult).toBeInstanceOf(DOMException);
    expect((holderResult as DOMException).name).toBe("AbortError");
  });

  it("leaves the lock held by the stealer after the holder is aborted", async () => {
    const folder = `t-${crypto.randomUUID()}`;
    const name = `opfs:${folder}/f`;
    const releaseHolder = deferred();
    const releaseStealer = deferred();

    const holder = withFileLock(async () => releaseHolder.promise, { folder, fileName: "f" }).catch(
      (e: unknown) => e,
    );
    await waitForLock(name, "held");

    const stealer = withFileLock(async () => releaseStealer.promise, {
      folder,
      fileName: "f",
      steal: true,
    });

    // The holder rejects with AbortError once the steal is granted,
    // so this await proves the steal happened without releasing anything.
    const holderError = await holder;
    expect((holderError as DOMException).name).toBe("AbortError");

    const snapshot = await navigator.locks.query();
    const heldByName = snapshot.held?.filter((l) => l.name === name) ?? [];
    expect(heldByName).toHaveLength(1);

    // Releasing the old holder now must not affect the stealer's lock
    releaseHolder.resolve();
    const stillHeld = await navigator.locks.query();
    expect(stillHeld.held?.filter((l) => l.name === name)).toHaveLength(1);

    releaseStealer.resolve();
    await stealer;
  });
});

type LockMode = "shared" | "exclusive";

// Each test gets a unique lock name, so parallel or repeated runs never collide.
const uniqueLockName = () => fileLockName(`test-${crypto.randomUUID()}`, "file.bin");

// Releases every lock held by the test suite, even if a test fails midway.
const releases: Array<() => void> = [];
afterEach(() => {
  releases.splice(0).forEach((release) => release());
});

/**
 * Holds a lock until `release()` is called.
 * `granted` resolves once the lock is actually granted, not just requested.
 */
function holdLock(name: string, mode: LockMode = "exclusive") {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));

  let markGranted!: () => void;
  const granted = new Promise<void>((resolve) => (markGranted = resolve));

  void navigator.locks.request(name, { mode }, async () => {
    markGranted();
    await gate; // keeps the lock until release() is called
  });

  releases.push(release);
  return { granted, release };
}

describe("waitForLock (browser)", () => {
  it("resolves when a held lock appears after the wait starts", async () => {
    const name = uniqueLockName();

    // Start waiting first, then take the lock, so the helper must poll.
    const waiting = waitForLock(name, "held", { timeoutMs: 2000 });
    const { granted } = holdLock(name);

    await expect(waiting).resolves.toBeUndefined();
    await granted;
  });

  it("resolves for a request that is queued behind another holder", async () => {
    const name = uniqueLockName();
    const holder = holdLock(name);
    await holder.granted;

    // This request cannot be granted until the holder releases, so it stays pending.
    void navigator.locks.request(name, { mode: "exclusive" }, async () => {});

    await expect(waitForLock(name, "pending", { timeoutMs: 2000 })).resolves.toBeUndefined();
  });

  it("rejects when the lock never becomes held", async () => {
    const name = uniqueLockName();

    await expect(waitForLock(name, "held", { timeoutMs: 100 })).rejects.toThrow(
      /never became held/,
    );
  });

  it("stops early when the signal is aborted", async () => {
    const name = uniqueLockName();
    const controller = new AbortController();
    const started = performance.now();

    const waiting = waitForLock(name, "held", {
      timeoutMs: 5000,
      signal: controller.signal,
    });
    controller.abort();

    // throwIfAborted() rethrows the signal's reason, a DOMException named AbortError.
    await expect(waiting).rejects.toMatchObject({ name: "AbortError" });
    expect(performance.now() - started).toBeLessThan(1000);
  });
});
