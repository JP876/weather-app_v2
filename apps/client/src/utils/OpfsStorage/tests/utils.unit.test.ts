import { describe, expect, it } from "vitest";
import { ancestorLockNames, fileLockName, normalizePath } from "../utils";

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
