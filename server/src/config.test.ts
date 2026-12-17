import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadPCloudConfig } from "./config.js";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

describe("loadPCloudConfig", () => {
  it("loads and validates a supported pCloud config", async () => {
    const directory = await mkdtemp(join(tmpdir(), "pcloud-config-"));
    temporaryDirectories.push(directory);
    const configPath = join(directory, "pcloud.json");
    await writeFile(
      configPath,
      JSON.stringify({
        auth_token: "test-token",
        base_url: "https://eapi.pcloud.com",
      }),
    );

    await expect(loadPCloudConfig(configPath)).resolves.toEqual({
      authToken: "test-token",
      baseUrl: "https://eapi.pcloud.com",
    });
  });

  it("rejects missing config without exposing a credential", async () => {
    const directory = await mkdtemp(join(tmpdir(), "pcloud-config-"));
    temporaryDirectories.push(directory);
    const configPath = join(directory, "missing.json");

    await expect(loadPCloudConfig(configPath)).rejects.toThrow(
      "pCloud config file is missing",
    );
  });

  it("rejects unsupported regions", async () => {
    const directory = await mkdtemp(join(tmpdir(), "pcloud-config-"));
    temporaryDirectories.push(directory);
    const configPath = join(directory, "pcloud.json");
    await writeFile(
      configPath,
      JSON.stringify({
        auth_token: "test-token",
        base_url: "https://example.com",
      }),
    );

    await expect(loadPCloudConfig(configPath)).rejects.toThrow(
      "Unsupported pCloud base URL",
    );
  });

  it("rejects malformed JSON with a redacted error", async () => {
    const directory = await mkdtemp(join(tmpdir(), "pcloud-config-"));
    temporaryDirectories.push(directory);
    const configPath = join(directory, "pcloud.json");
    await writeFile(configPath, '{"auth_token":"secret-token"');

    await expect(loadPCloudConfig(configPath)).rejects.toThrow(
      "pCloud config file contains invalid JSON",
    );
  });
});
