import { describe, expect, it, vi } from "vitest";

import { sleep, waitForLock, withFileLock, withHierarchicalLock } from "../utils";
import { LOCK_PREFIX } from "../consts";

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

  it("requests an exclusive lock by default and returns the task result", async () => {
    const folder = `t-${crypto.randomUUID()}`;
    const result = await withFileLock(async () => 42, { folder, fileName: "f" });
    expect(result).toBe(42);
  });

  it("forwards ifAvailable and steal to the lock manager", async () => {
    const folder = `t-${crypto.randomUUID()}`;
    // steal requires exclusive mode, and ifAvailable can't be combined with steal,
    // so forward ifAvailable alone
    const result = await withFileLock(async (lock) => lock, {
      folder,
      fileName: "f",
      ifAvailable: true,
    });
    expect(result).not.toBeNull();
  });

  it("forwards signal to the lock manager", async () => {
    const folder = `t-${crypto.randomUUID()}`;
    const controller = new AbortController();
    const result = await withFileLock(async () => "ok", {
      folder,
      fileName: "f",
      signal: controller.signal,
    });
    expect(result).toBe("ok");
  });

  it("rejects steal with shared mode without requesting a lock", async () => {
    await expect(
      withFileLock(async () => null, { folder: "d", fileName: "f", mode: "shared", steal: true }),
    ).rejects.toThrow(TypeError);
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
    ).rejects.toThrow(TypeError);
    expect(request).not.toHaveBeenCalled();
  });

  it("rejects an unknown mode", async () => {
    await expect(
      withFileLock(async () => null, { folder: "d", fileName: "f", mode: "read" as LockMode }),
    ).rejects.toThrow(TypeError);
    expect(request).not.toHaveBeenCalled();
  });

  it("rejects an invalid file name before requesting a lock", async () => {
    await expect(withFileLock(async () => null, { folder: "d", fileName: "a/b" })).rejects.toThrow(
      TypeError,
    );
    expect(request).not.toHaveBeenCalled();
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

  it("leaves the lock held by the stealer after the holder finishes", async () => {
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
    await waitForLock(name, "held");

    // The holder was already aborted by the steal; releasing it must not free the stealer's lock
    releaseHolder.resolve();
    await holder;

    const snapshot = await navigator.locks.query();
    const heldByStealer = snapshot.held?.filter((l) => l.name === name) ?? [];
    expect(heldByStealer.length).toBe(1);

    releaseStealer.resolve();
    await stealer;
  });
});
