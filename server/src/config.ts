import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

export type PCloudConfig = {
  authToken: string;
  baseUrl: string;
};

const SUPPORTED_BASE_URLS = new Set([
  "https://api.pcloud.com",
  "https://eapi.pcloud.com",
]);

function resolveConfigPath(configPath: string): string {
  if (configPath === "~/.pcloud.json") {
    return join(homedir(), ".pcloud.json");
  }
  if (configPath.startsWith("~/")) {
    return join(homedir(), configPath.slice(2));
  }
  return configPath;
}

export async function loadPCloudConfig(
  configPath: string = "~/.pcloud.json",
): Promise<PCloudConfig> {
  let contents: string;
  try {
    contents = await readFile(resolveConfigPath(configPath), "utf8");
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      throw new Error("pCloud config file is missing");
    }
    throw new Error("Unable to read pCloud config file");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(contents);
  } catch {
    throw new Error("pCloud config file contains invalid JSON");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("pCloud config file must contain a JSON object");
  }

  const record = parsed as Record<string, unknown>;
  const authToken = record.auth_token;
  const baseUrl = record.base_url;

  if (typeof authToken !== "string" || authToken.trim() === "") {
    throw new Error("pCloud config auth_token is missing");
  }
  if (typeof baseUrl !== "string" || !SUPPORTED_BASE_URLS.has(baseUrl)) {
    throw new Error("Unsupported pCloud base URL");
  }

  return { authToken, baseUrl };
}
