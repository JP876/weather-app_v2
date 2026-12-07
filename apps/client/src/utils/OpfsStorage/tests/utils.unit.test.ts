import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ancestorLockNames,
  assertFileName,
  fileLockName,
  normalizePath,
  segmentsOf,
} from "../utils";
import { sleep } from "@weather-sphere/utils";

describe("normalizePath", () => {
  it("removes redundant slashes and dot segments", () => {
    expect(normalizePath("a//b/./c/")).toBe("a/b/c");
  });

  it("returns an empty string for the root", () => {
    expect(normalizePath("")).toBe("");
    expect(normalizePath("/")).toBe("");
    expect(normalizePath("./")).toBe("");
  });

  it("rejects parent traversal", () => {
    expect(() => normalizePath("a/../b")).toThrow(TypeError);
  });
});

describe("fileLockName", () => {
  it("omits the leading slash for root files", () => {
    expect(fileLockName("", "notes.txt")).toBe("opfs:notes.txt");
  });

  it("produces the same name for equivalent folder spellings", () => {
    const expected = "opfs:models/llm/weights.bin";
    expect(fileLockName("models/llm", "weights.bin")).toBe(expected);
    expect(fileLockName("/models/llm/", "weights.bin")).toBe(expected);
    expect(fileLockName("models//llm/./", "weights.bin")).toBe(expected);
  });

  it("treats root-equivalent folders the same as the root", () => {
    expect(fileLockName("/", "notes.txt")).toBe("opfs:notes.txt");
    expect(fileLockName("./", "notes.txt")).toBe("opfs:notes.txt");
  });

  it("rejects parent traversal in the folder", () => {
    expect(() => fileLockName("a/../b", "x")).toThrow(TypeError);
  });
});

describe("ancestorLockNames", () => {
  it("returns the root first, then each level top-down", () => {
    expect(ancestorLockNames("models/llm")).toEqual(["opfs:", "opfs:models", "opfs:models/llm"]);
  });

  it("returns only the root for the root folder", () => {
    expect(ancestorLockNames("")).toEqual(["opfs:"]);
  });
});

describe("normalizePath", () => {
  it.each([
    ["", ""],
    ["a", "a"],
    ["/a/b/", "a/b"],
    ["a//b", "a/b"],
    ["./a/./b", "a/b"],
    // The prefix belongs to lock names, so it is stripped from folder paths.
    ["opfs:models", "models"],
    ["opfs:models/sub", "models/sub"],
    // Names that merely contain dots are valid segments, not traversal.
    ["a..b", "a..b"],
    ["...", "..."],
  ])("normalizes %j to %j", (input, expected) => {
    expect(normalizePath(input)).toBe(expected);
  });

  it.each(["..", "../x", "a/../b", "a/..", "opfs:../x", "./../x"])(
    "rejects traversal in %j",
    (path) => {
      expect(() => normalizePath(path)).toThrow(TypeError);
    },
  );

  it.each(["a\\b", "a\0b", "opfs:a\\b"])("rejects invalid characters in %j", (path) => {
    expect(() => normalizePath(path)).toThrow(TypeError);
  });

  // Normalizing an already normalized path must not change it.
  it.each(["models", "models/sub", "", "opfs:models"])("is idempotent for %j", (input) => {
    const once = normalizePath(input);
    expect(normalizePath(once)).toBe(once);
  });
});

describe("segmentsOf", () => {
  it("returns no segments for the root", () => {
    expect(segmentsOf("")).toEqual([]);
    expect(segmentsOf("/./")).toEqual([]);
  });

  it("splits a normalized path", () => {
    expect(segmentsOf("/a//b/")).toEqual(["a", "b"]);
  });
});

describe("assertFileName", () => {
  it.each(["", ".", "..", "a/b", "a\\b", "a\0b"])("rejects %j", (name) => {
    expect(() => assertFileName(name)).toThrow(TypeError);
  });

  it("accepts a plain name", () => {
    expect(() => assertFileName("data.json")).not.toThrow();
  });

  it.each([
    ["", "empty string"],
    [".", "current directory"],
    ["..", "parent directory"],
    ["a/b", "contains a slash"],
    ["a\\b", "contains a backslash"],
    ["a\0b", "contains a NUL byte"],
    ["my file.bin", "contains a space"],
    ["a".repeat(129), "exceeds 128 characters"],
  ])("rejects %j (%s)", (name) => {
    expect(() => assertFileName(name)).toThrow(TypeError);
  });

  it.each([
    ["a", "single character"],
    ["olmo2-1b.litertlm", "typical model file"],
    ["..hidden", "leading dots inside a longer name"],
    ["a".repeat(128), "exactly 128 characters"],
  ])("accepts %j (%s)", (name) => {
    expect(() => assertFileName(name)).not.toThrow();
  });
});

describe("fileLockName", () => {
  it("prefixes the folder and file", () => {
    expect(fileLockName("/data/", "x.json")).toBe("opfs:data/x.json");
  });

  it("uses the prefix alone for the root folder", () => {
    expect(fileLockName("", "x.json")).toBe("opfs:x.json");
  });

  it("does not let a file name create a nested lock path", () => {
    expect(() => fileLockName("data", "x/y")).toThrow(TypeError);
  });
});

describe("sleep", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("rejects immediately when aborted during backoff", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    // Arrange: start a 1000 ms sleep
    const pending = sleep(1000, controller.signal);
    // attach the rejection assertion BEFORE aborting
    const assertion = expect(pending).rejects.toMatchObject({ name: "AbortError" });
    // call controller.abort()
    controller.abort();
    // assert the rejection is an AbortError (check error.name)
    await assertion;
  });
});
