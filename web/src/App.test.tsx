import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

describe("folder browser", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loads the root folder and displays files and folders", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          id: "0",
          name: "My pCloud",
          contents: [
            {
              id: "9007199254740993",
              name: "Documents",
              kind: "folder",
              parentId: "0",
              modified: null,
              size: null,
            },
            {
              id: "9007199254740994",
              name: "report.pdf",
              kind: "file",
              parentId: "0",
              modified: "2026-01-02T03:04:05Z",
              size: 12,
            },
          ],
        }),
      })),
    );

    render(<App />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "My pCloud" })).toBeVisible(),
    );
    expect(screen.getByRole("button", { name: "Open Documents" })).toBeVisible();
    expect(screen.getByText("report.pdf")).toBeVisible();
  });

  it("shows an explicit error when the folder API fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ error: "pCloud API error 2000: Log in failed" }),
      })),
    );

    render(<App />);

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent("pCloud API error 2000: Log in failed");
  });
});
