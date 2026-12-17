import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";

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
