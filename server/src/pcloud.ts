export type PCloudEntry = {
  id: string;
  name: string;
  kind: "folder" | "file";
  parentId: string | null;
  modified: string | null;
  size: number | null;
};

export type PCloudFolderListing = {
  id: string;
  name: string;
  contents: PCloudEntry[];
};

type PCloudAdapterOptions = {
  baseUrl: string;
  authToken: string;
  fetch?: typeof globalThis.fetch;
};

function idAsString(value: unknown): string | null {
  if (typeof value === "string" && value !== "") {
    return value;
  }
  if (typeof value === "number" && Number.isSafeInteger(value)) {
    return String(value);
  }
  return null;
}

export class PCloudAdapter {
  private readonly baseUrl: string;
  private readonly authToken: string;
  private readonly fetch: typeof globalThis.fetch;

  constructor(options: PCloudAdapterOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.authToken = options.authToken;
    this.fetch = options.fetch ?? globalThis.fetch;
  }

  async listFolder(folderId: string): Promise<PCloudFolderListing> {
    const url = new URL("/listfolder", this.baseUrl);
    url.searchParams.set("auth", this.authToken);
    url.searchParams.set("folderid", folderId);

    let response: Response;
    try {
      response = await this.fetch(url);
    } catch {
      throw new Error("Unable to connect to pCloud");
    }

    if (!response.ok) {
      throw new Error(`pCloud request failed with HTTP ${response.status}`);
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error("pCloud returned invalid JSON");
    }

    if (!payload || typeof payload !== "object") {
      throw new Error("pCloud returned an invalid listfolder response");
    }

    const record = payload as Record<string, unknown>;
    if (record.result !== 0) {
      const result =
        typeof record.result === "number" ? String(record.result) : "unknown";
      const detail =
        typeof record.error === "string" ? `: ${record.error}` : "";
      throw new Error(`pCloud API error ${result}${detail}`);
    }

    const metadata = record.metadata;
    if (
      !metadata ||
      typeof metadata !== "object" ||
      Array.isArray(metadata)
    ) {
      throw new Error("pCloud returned an invalid listfolder response");
    }

    const folder = metadata as Record<string, unknown>;
    const id = idAsString(folder.id ?? folder.folderid);
    if (
      id === null ||
      typeof folder.name !== "string" ||
      !Array.isArray(folder.contents)
    ) {
      throw new Error("pCloud returned an invalid listfolder response");
    }

    const contents: PCloudEntry[] = [];
    for (const item of folder.contents) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new Error("pCloud returned an invalid listfolder response");
      }

      const entry = item as Record<string, unknown>;
      const kind = entry.isfolder === true ? "folder" : "file";
      const idValue = idAsString(
        kind === "folder" ? entry.folderid ?? entry.id : entry.fileid ?? entry.id,
      );
      const parentId = idAsString(entry.parentfolderid);
      if (
        idValue === null ||
        typeof entry.name !== "string" ||
        typeof entry.isfolder !== "boolean"
      ) {
        throw new Error("pCloud returned an invalid listfolder response");
      }

      contents.push({
        id: idValue,
        name: entry.name,
        kind,
        parentId,
        modified:
          typeof entry.modified === "string" ? entry.modified : null,
        size:
          kind === "file" &&
          typeof entry.size === "number" &&
          Number.isSafeInteger(entry.size)
            ? entry.size
            : null,
      });
    }

    return { id, name: folder.name, contents };
  }
}
