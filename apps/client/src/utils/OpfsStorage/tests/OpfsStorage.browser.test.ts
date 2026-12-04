import { afterEach, beforeEach, describe, expect, it } from "vitest";
import OpfsStorage from "..";

// A unique directory per test avoids collisions if tests ever run in parallel
let storage: OpfsStorage;

beforeEach(() => {
  storage = new OpfsStorage(`test-${crypto.randomUUID()}`);
});

afterEach(async () => {
  await storage.clear();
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
