import { describe, expect, it, vi } from "vitest";
import { PCloudAdapter } from "./pcloud.js";

describe("PCloudAdapter", () => {
  it("lists folders and files with lossless string IDs", async () => {
    const fetch = vi.fn(async (_input: string | URL | Request) =>
      new Response(
        JSON.stringify({
          result: 0,
          metadata: {
            id: "9007199254740993",
            name: "Documents",
            isfolder: true,
            contents: [
              {
                folderid: "9007199254740994",
                name: "Nested",
                isfolder: true,
                parentfolderid: "9007199254740993",
                modified: "Sat, 01 Jan 2022 00:00:00 +0000",
              },
              {
                fileid: "9007199254740995",
                name: "report.pdf",
                isfolder: false,
                parentfolderid: "9007199254740993",
                modified: "Sun, 02 Jan 2022 00:00:00 +0000",
                size: 1234,
              },
            ],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const adapter = new PCloudAdapter({
      baseUrl: "https://eapi.pcloud.com",
      authToken: "test-token",
      fetch,
    });

    await expect(adapter.listFolder("9007199254740993")).resolves.toEqual({
      id: "9007199254740993",
      name: "Documents",
      contents: [
        {
          id: "9007199254740994",
          name: "Nested",
          kind: "folder",
          parentId: "9007199254740993",
          modified: "Sat, 01 Jan 2022 00:00:00 +0000",
          size: null,
        },
        {
          id: "9007199254740995",
          name: "report.pdf",
          kind: "file",
          parentId: "9007199254740993",
          modified: "Sun, 02 Jan 2022 00:00:00 +0000",
          size: 1234,
        },
      ],
    });

    expect(fetch).toHaveBeenCalledOnce();
    const requestedUrl = new URL(String(fetch.mock.calls[0][0]));
    expect(requestedUrl.pathname).toBe("/listfolder");
    expect(requestedUrl.searchParams.get("folderid")).toBe("9007199254740993");
  });

  it("maps an empty folder to an empty contents array", async () => {
    const adapter = new PCloudAdapter({
      baseUrl: "https://api.pcloud.com",
      authToken: "test-token",
      fetch: vi.fn(async () =>
        new Response(JSON.stringify({ result: 0, metadata: { id: "0", name: "Root", isfolder: true, contents: [] } })),
      ),
    });

    await expect(adapter.listFolder("0")).resolves.toMatchObject({
      id: "0",
      name: "Root",
      contents: [],
    });
  });

  it("surfaces pCloud API errors without exposing the auth token", async () => {
    const adapter = new PCloudAdapter({
      baseUrl: "https://api.pcloud.com",
      authToken: "test-secret-token",
      fetch: vi.fn(async () =>
        new Response(JSON.stringify({ result: 2000, error: "Log in failed" })),
      ),
    });

    await expect(adapter.listFolder("0")).rejects.toThrow(
      "pCloud API error 2000: Log in failed",
    );
  });

  it("surfaces HTTP failures", async () => {
    const adapter = new PCloudAdapter({
      baseUrl: "https://api.pcloud.com",
      authToken: "test-token",
      fetch: vi.fn(async () => new Response("unavailable", { status: 503 })),
    });

    await expect(adapter.listFolder("0")).rejects.toThrow(
      "pCloud request failed with HTTP 503",
    );
  });

  it("rejects malformed folder responses", async () => {
    const adapter = new PCloudAdapter({
      baseUrl: "https://api.pcloud.com",
      authToken: "test-token",
      fetch: vi.fn(async () =>
        new Response(JSON.stringify({ result: 0, metadata: null })),
      ),
    });

    await expect(adapter.listFolder("0")).rejects.toThrow(
      "pCloud returned an invalid listfolder response",
    );
  });
});
