import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { TagStore } from "./tags.js";

describe("folder API", () => {
  it("returns pCloud folder metadata with string IDs", async () => {
    const listFolder = vi.fn(async () => ({
      id: "9007199254740993",
      name: "Documents",
      contents: [
        {
          id: "9007199254740994",
          name: "report.pdf",
          kind: "file" as const,
          parentId: "9007199254740993",
          modified: null,
          size: 12,
        },
      ],
    }));
    const app = createApp({
      pcloud: { listFolder },
      frontendOrigin: "http://127.0.0.1:5173",
    });

    const response = await app.inject({
      method: "GET",
      url: "/folders/9007199254740993",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      id: "9007199254740993",
      name: "Documents",
      contents: [
        {
          id: "9007199254740994",
          name: "report.pdf",
          kind: "file",
          parentId: "9007199254740993",
          modified: null,
          size: 12,
        },
      ],
    });
    expect(listFolder).toHaveBeenCalledWith("9007199254740993");
    await app.close();
  });

  it("rejects folder IDs that are not decimal strings", async () => {
    const listFolder = vi.fn();
    const app = createApp({
      pcloud: { listFolder },
      frontendOrigin: "http://127.0.0.1:5173",
    });

    const response = await app.inject({
      method: "GET",
      url: "/folders/not-a-number",
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: "Invalid folder ID" });
    expect(listFolder).not.toHaveBeenCalled();
    await app.close();
  });

  it("returns an explicit upstream error when pCloud listing fails", async () => {
    const app = createApp({
      pcloud: {
        listFolder: vi.fn(async () => {
          throw new Error("pCloud API error 2000: Log in failed");
        }),
      },
      frontendOrigin: "http://127.0.0.1:5173",
    });

    const response = await app.inject({
      method: "GET",
      url: "/folders/0",
    });

    expect(response.statusCode).toBe(502);
    expect(response.json()).toEqual({
      error: "pCloud API error 2000: Log in failed",
    });
    await app.close();
  });

  it("allows CORS only from the configured frontend origin", async () => {
    const app = createApp({
      pcloud: { listFolder: vi.fn() },
      frontendOrigin: "http://127.0.0.1:5173",
    });

    const allowed = await app.inject({
      method: "OPTIONS",
      url: "/folders/0",
      headers: { origin: "http://127.0.0.1:5173" },
    });
    const denied = await app.inject({
      method: "OPTIONS",
      url: "/folders/0",
      headers: { origin: "http://localhost:5173" },
    });

    expect(allowed.statusCode).toBe(204);
    expect(allowed.headers["access-control-allow-origin"]).toBe(
      "http://127.0.0.1:5173",
    );
    expect(denied.statusCode).toBe(403);
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
    await app.close();
  });
});

describe("tag API", () => {
  it("adds, lists, and removes tags for a 64-bit file ID", async () => {
    const tags = new TagStore(":memory:");
    const app = createApp({
      pcloud: { listFolder: vi.fn() },
      frontendOrigin: "http://127.0.0.1:5173",
      tags,
    });
    const fileId = "9223372036854775807";

    const created = await app.inject({
      method: "POST",
      url: `/files/${fileId}/tags`,
      payload: { name: "  Holiday   Photos " },
    });
    const listed = await app.inject({
      method: "GET",
      url: `/files/${fileId}/tags`,
    });
    const removed = await app.inject({
      method: "DELETE",
      url: `/files/${fileId}/tags?name=holiday%20photos`,
    });

    expect(created.statusCode).toBe(200);
    expect(created.json()).toEqual({
      fileId,
      tags: [{ name: "holiday photos", displayName: "Holiday Photos" }],
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json()).toEqual(created.json());
    expect(removed.statusCode).toBe(200);
    expect(removed.json()).toEqual({ fileId, tags: [] });
    tags.close();
    await app.close();
  });

  it("reuses the original display name and finds files by tag", async () => {
    const tags = new TagStore(":memory:");
    const app = createApp({
      pcloud: { listFolder: vi.fn() },
      frontendOrigin: "http://127.0.0.1:5173",
      tags,
    });

    await app.inject({
      method: "POST",
      url: "/files/10/tags",
      payload: { name: "Holiday" },
    });
    const reused = await app.inject({
      method: "POST",
      url: "/files/2/tags",
      payload: { name: " holiday " },
    });
    const found = await app.inject({
      method: "GET",
      url: "/tags/files?name=HOLIDAY",
    });

    expect(reused.statusCode).toBe(200);
    expect(reused.json()).toEqual({
      fileId: "2",
      tags: [{ name: "holiday", displayName: "Holiday" }],
    });
    expect(found.statusCode).toBe(200);
    expect(found.json()).toEqual({
      name: "holiday",
      displayName: "Holiday",
      fileIds: ["2", "10"],
    });
    tags.close();
    await app.close();
  });

  it("rejects invalid file IDs and tag names", async () => {
    const tags = new TagStore(":memory:");
    const app = createApp({
      pcloud: { listFolder: vi.fn() },
      frontendOrigin: "http://127.0.0.1:5173",
      tags,
    });

    const badFile = await app.inject({
      method: "GET",
      url: "/files/01/tags",
    });
    const badName = await app.inject({
      method: "POST",
      url: "/files/1/tags",
      payload: { name: "   " },
    });
    const missingName = await app.inject({
      method: "GET",
      url: "/tags/files",
    });

    expect(badFile.statusCode).toBe(400);
    expect(badFile.json()).toEqual({ error: "Invalid file ID" });
    expect(badName.statusCode).toBe(400);
    expect(badName.json()).toEqual({ error: "Invalid tag name" });
    expect(missingName.statusCode).toBe(400);
    expect(missingName.json()).toEqual({ error: "Invalid tag name" });
    expect(tags.listForFile("1")).toEqual([]);
    tags.close();
    await app.close();
  });

  it("returns the tag store error instead of an empty tag list", async () => {
    const app = createApp({
      pcloud: { listFolder: vi.fn() },
      frontendOrigin: "http://127.0.0.1:5173",
      tags: {
        attach() {
          throw new Error("unable to write tags");
        },
        detach() {
          return [];
        },
        listForFile() {
          throw new Error("unable to read tags");
        },
        findFiles() {
          return { tag: null, fileIds: [] };
        },
      },
    });

    const response = await app.inject({
      method: "GET",
      url: "/files/1/tags",
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ error: "unable to read tags" });
    await app.close();
  });

  it("reports a missing tag store instead of returning no tags", async () => {
    const app = createApp({
      pcloud: { listFolder: vi.fn() },
      frontendOrigin: "http://127.0.0.1:5173",
    });

    const response = await app.inject({
      method: "POST",
      url: "/files/1/tags",
      payload: { name: "holiday" },
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ error: "Tag store is not configured" });
    await app.close();
  });

  it("allows tag mutations only from the configured frontend origin", async () => {
    const app = createApp({
      pcloud: { listFolder: vi.fn() },
      frontendOrigin: "http://127.0.0.1:5173",
      tags: new TagStore(":memory:"),
    });

    const allowed = await app.inject({
      method: "OPTIONS",
      url: "/files/1/tags",
      headers: { origin: "http://127.0.0.1:5173" },
    });
    const denied = await app.inject({
      method: "OPTIONS",
      url: "/files/1/tags",
      headers: { origin: "http://localhost:5173" },
    });

    expect(allowed.statusCode).toBe(204);
    expect(allowed.headers["access-control-allow-origin"]).toBe(
      "http://127.0.0.1:5173",
    );
    expect(allowed.headers["access-control-allow-methods"]).toBe(
      "GET, POST, DELETE, OPTIONS",
    );
    expect(denied.statusCode).toBe(403);
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
    await app.close();
  });
});
