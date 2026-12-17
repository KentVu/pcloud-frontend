import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

  it("shows an explicit empty state", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          id: "0",
          name: "My pCloud",
          contents: [],
        }),
      })),
    );

    render(<App />);

    expect(
      await screen.findByText("This folder is empty."),
    ).toBeVisible();
  });

  it("navigates into a folder and can return to the root", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string) => ({
        ok: true,
        json: async () => {
          if (_url === "/folders/9007199254740993") {
            return {
              id: "9007199254740993",
              name: "Documents",
              contents: [],
            };
          }
          return {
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
            ],
          };
        },
      })),
    );

    render(<App />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Open Documents" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Documents" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Back to root" }));
    expect(
      await screen.findByRole("heading", { name: "My pCloud" }),
    ).toBeVisible();
  });
});
