import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { TagStore } from "./tags.js";

const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

function temporaryDatabasePath(): string {
  const directory = mkdtempSync(join(tmpdir(), "pcloud-tags-"));
  directories.push(directory);
  return join(directory, "tags.sqlite");
}

describe("tag store", () => {
  it("reuses one tag when the name differs only by case or whitespace", () => {
    const store = new TagStore(":memory:");

    expect(store.attach("1", "  Holiday   Photos ")).toEqual([
      { name: "holiday photos", displayName: "Holiday Photos" },
    ]);
    expect(store.attach("2", "holiday photos")).toEqual([
      { name: "holiday photos", displayName: "Holiday Photos" },
    ]);
    store.close();
  });

  it("keeps a 64-bit file ID attached to its tags", () => {
    const store = new TagStore(":memory:");
    const fileId = "9223372036854775807";

    store.attach(fileId, "receipt");
    store.attach(fileId, "Tax");

    expect(store.listForFile(fileId)).toEqual([
      { name: "receipt", displayName: "receipt" },
      { name: "tax", displayName: "Tax" },
    ]);
    store.close();
  });

  it("does not duplicate an association that is attached twice", () => {
    const store = new TagStore(":memory:");

    store.attach("15", "scan");
    expect(store.attach("15", "SCAN")).toEqual([
      { name: "scan", displayName: "scan" },
    ]);
    store.close();
  });

  it("removes one tag without removing that tag from another file", () => {
    const store = new TagStore(":memory:");

    store.attach("4", "keep");
    store.attach("4", "drop");
    store.attach("5", "drop");

    expect(store.detach("4", " DROP ")).toEqual([
      { name: "keep", displayName: "keep" },
    ]);
    expect(store.listForFile("5")).toEqual([
      { name: "drop", displayName: "drop" },
    ]);
    expect(store.detach("4", "missing")).toEqual([
      { name: "keep", displayName: "keep" },
    ]);
    store.close();
  });

  it("rejects empty tag names and file IDs that are not sqlite integers", () => {
    const store = new TagStore(":memory:");

    expect(() => store.attach("1", "   ")).toThrowError("Invalid tag name");
    expect(() => store.attach("1", "x".repeat(65))).toThrowError(
      "Invalid tag name",
    );
    expect(() => store.attach("1", "bad\u0000name")).toThrowError(
      "Invalid tag name",
    );
    expect(() => store.attach("01", "ok")).toThrowError("Invalid file ID");
    expect(() => store.attach("9223372036854775808", "ok")).toThrowError(
      "Invalid file ID",
    );
    expect(store.listForFile("1")).toEqual([]);
    store.close();
  });

  it("rolls back the whole batch when a later tag name is invalid", () => {
    const store = new TagStore(":memory:");
    store.attach("7", "keep");

    expect(() => store.attachAll("7", ["brand-new", "   "])).toThrowError(
      "Invalid tag name",
    );

    expect(store.listForFile("7")).toEqual([
      { name: "keep", displayName: "keep" },
    ]);
    expect(store.findFiles("brand-new")).toEqual({ tag: null, fileIds: [] });
    store.close();
  });

  it("finds file IDs for a tag in numeric order", () => {
    const store = new TagStore(":memory:");
    store.attach("10", "Holiday");
    store.attach("2", "holiday");
    store.attach("2", "other");

    expect(store.findFiles("  HOLIDAY ")).toEqual({
      tag: { name: "holiday", displayName: "Holiday" },
      fileIds: ["2", "10"],
    });
    expect(store.findFiles("absent")).toEqual({ tag: null, fileIds: [] });
    expect(() => store.findFiles(" ")).toThrowError("Invalid tag name");
    store.close();
  });

  it("reloads tags from a file-backed database", () => {
    const filename = temporaryDatabasePath();
    const first = new TagStore(filename);
    first.attach("42", "saved");
    first.close();

    const second = new TagStore(filename);
    expect(second.listForFile("42")).toEqual([
      { name: "saved", displayName: "saved" },
    ]);
    second.close();
  });

  it("reports a database path that cannot be opened", () => {
    expect(() => new TagStore("/no/such/dir/tags.sqlite")).toThrowError(
      "Unable to open tag database",
    );
  });
});
