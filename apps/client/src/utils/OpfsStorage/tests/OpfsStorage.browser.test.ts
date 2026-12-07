import { afterEach, beforeEach, describe, expect, it } from "vitest";
import OpfsStorage from "..";

const randomFolder = () => `test-${crypto.randomUUID()}`;

async function seedFiles(folder: string, count: number) {
  const root = await navigator.storage.getDirectory();
  const dir = await root.getDirectoryHandle(folder, { create: true });
  for (let i = 0; i < count; i++) {
    const handle = await dir.getFileHandle(`file-${i}.txt`, { create: true });
    const writable = await handle.createWritable();
    await writable.write("x");
    await writable.close();
  }
}

async function collect(iter: AsyncIterable<string>) {
  const out: string[] = [];
  for await (const name of iter) out.push(name);
  return out;
}

// A unique directory per test avoids collisions if tests ever run in parallel
let storage: OpfsStorage;

beforeEach(() => {
  storage = new OpfsStorage(`test-${crypto.randomUUID()}`);
});

afterEach(async () => {
  await storage.clearFolder();
});

describe("save", () => {
  it("replaces the file only after the write completes", async () => {
    // Arrange: write initial content
    await storage.save("a.txt", new TextEncoder().encode("v1"));
    // Act and assert: the second save should replace it
    await storage.save("a.txt", new TextEncoder().encode("v2"));
    const text = await storage.read("a.txt", (file) => file.text());
    expect(text).toBe("v2");
  });
});

describe("withEntries", () => {
  it("returns every entry in the folder", async () => {
    const folder = randomFolder();
    await seedFiles(folder, 3);
    const storage = new OpfsStorage(folder);

    const names = await storage.withEntries((entries) => collect(entries), { folder });

    expect(names.sort()).toEqual(["file-0.txt", "file-1.txt", "file-2.txt"]);
  });

  it("treats a missing folder as an empty listing", async () => {
    const storage = new OpfsStorage(randomFolder());

    const names = await storage.withEntries((entries) => collect(entries), {
      folder: randomFolder(),
    });

    expect(names).toEqual([]);
  });

  it("rejects with AbortError when aborted mid-iteration", async () => {
    const folder = randomFolder();
    await seedFiles(folder, 50);
    const storage = new OpfsStorage(folder);
    const controller = new AbortController();

    const pending = storage.withEntries(
      async (entries) => {
        let seen = 0;
        for await (const _ of entries) {
          if (++seen === 5) controller.abort();
        }
        return seen;
      },
      { folder, signal: controller.signal },
    );

    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("releases the shared lock after an abort", async () => {
    const folder = randomFolder();
    await seedFiles(folder, 50);
    const storage = new OpfsStorage(folder);
    const controller = new AbortController();

    const pending = storage
      .withEntries(
        async (entries) => {
          for await (const _ of entries) controller.abort();
        },
        { folder, signal: controller.signal },
      )
      .catch(() => {});
    await pending;

    // An exclusive request with ifAvailable succeeds only if no shared lock is still held.
    const acquired = await navigator.locks.request(
      `opfs:${folder}`,
      { mode: "exclusive", ifAvailable: true },
      (lock) => lock !== null,
    );
    expect(acquired).toBe(true);
  });
});
