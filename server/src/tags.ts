import { DatabaseSync } from "node:sqlite";
import type { SQLOutputValue, StatementSync } from "node:sqlite";

export type StoredTag = {
  name: string;
  displayName: string;
};

export type TagSearch = {
  tag: StoredTag | null;
  fileIds: string[];
};

const FILE_ID_PATTERN = /^(0|[1-9]\d*)$/;
const MAX_SQLITE_INT = 9223372036854775807n;
const MAX_TAG_LENGTH = 64;

function normalizeTag(input: string): StoredTag {
  const displayName = input.trim().replace(/\s+/g, " ");
  if (
    displayName.length === 0 ||
    displayName.length > MAX_TAG_LENGTH ||
    /[\u0000-\u001f\u007f]/.test(displayName)
  ) {
    throw new Error("Invalid tag name");
  }

  return { name: displayName.toLowerCase(), displayName };
}

function parseFileId(fileId: string): bigint {
  if (!FILE_ID_PATTERN.test(fileId)) {
    throw new Error("Invalid file ID");
  }

  const value = BigInt(fileId);
  if (value > MAX_SQLITE_INT) {
    throw new Error("Invalid file ID");
  }
  return value;
}

function textColumn(value: SQLOutputValue, label: string): string {
  if (typeof value !== "string") {
    throw new Error(`Tag database returned an invalid ${label}`);
  }
  return value;
}

function fileIdText(value: SQLOutputValue): string {
  if (typeof value !== "bigint") {
    throw new Error("Tag database returned an invalid file ID");
  }
  return value.toString();
}

export class TagStore {
  private readonly db: DatabaseSync;
  private readonly upsertTag: StatementSync;
  private readonly linkTag: StatementSync;
  private readonly unlinkTag: StatementSync;
  private readonly selectTagsForFile: StatementSync;
  private readonly selectTag: StatementSync;
  private readonly selectFileIds: StatementSync;

  constructor(filename: string) {
    let database: DatabaseSync | undefined;
    try {
      database = new DatabaseSync(filename, { readBigInts: true });
      this.db = database;
      database.exec(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          version INTEGER PRIMARY KEY
        );
        CREATE TABLE IF NOT EXISTS tags (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL UNIQUE,
          display_name TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS file_tags (
          file_id INTEGER NOT NULL,
          tag_id INTEGER NOT NULL,
          PRIMARY KEY (file_id, tag_id),
          FOREIGN KEY (tag_id) REFERENCES tags(id)
        );
        INSERT OR IGNORE INTO schema_migrations (version) VALUES (1);
      `);
      this.upsertTag = database.prepare(
        "INSERT OR IGNORE INTO tags (name, display_name) VALUES (?, ?)",
      );
      this.linkTag = database.prepare(
        `INSERT OR IGNORE INTO file_tags (file_id, tag_id)
         SELECT ?, id FROM tags WHERE name = ?`,
      );
      this.unlinkTag = database.prepare(
        `DELETE FROM file_tags
         WHERE file_id = ?
           AND tag_id = (SELECT id FROM tags WHERE name = ?)`,
      );
      this.selectTagsForFile = database.prepare(
        `SELECT tags.name AS name, tags.display_name AS display_name
         FROM file_tags
         JOIN tags ON tags.id = file_tags.tag_id
         WHERE file_tags.file_id = ?
         ORDER BY tags.name`,
      );
      this.selectTag = database.prepare(
        "SELECT name, display_name FROM tags WHERE name = ?",
      );
      this.selectFileIds = database.prepare(
        `SELECT file_id
         FROM file_tags
         WHERE tag_id = (SELECT id FROM tags WHERE name = ?)
         ORDER BY file_id`,
      );
      this.selectFileIds.setReadBigInts(true);
    } catch (error) {
      if (database?.isOpen) {
        database.close();
      }
      throw new Error("Unable to open tag database", { cause: error });
    }
  }

  close(): void {
    this.db.close();
  }

  attach(fileId: string, displayName: string): StoredTag[] {
    return this.attachAll(fileId, [displayName]);
  }

  attachAll(fileId: string, displayNames: readonly string[]): StoredTag[] {
    const id = parseFileId(fileId);
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const displayName of displayNames) {
        const tag = normalizeTag(displayName);
        this.upsertTag.run(tag.name, tag.displayName);
        this.linkTag.run(id, tag.name);
      }
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }

    return this.listForFile(fileId);
  }

  detach(fileId: string, name: string): StoredTag[] {
    const id = parseFileId(fileId);
    const tag = normalizeTag(name);
    this.unlinkTag.run(id, tag.name);
    return this.listForFile(fileId);
  }

  listForFile(fileId: string): StoredTag[] {
    const id = parseFileId(fileId);
    return this.selectTagsForFile.all(id).map((row) => ({
      name: textColumn(row.name, "tag name"),
      displayName: textColumn(row.display_name, "tag display name"),
    }));
  }

  findFiles(name: string): TagSearch {
    const normalized = normalizeTag(name);
    const row = this.selectTag.get(normalized.name);
    if (!row) {
      return { tag: null, fileIds: [] };
    }

    const fileIds = this.selectFileIds
      .all(normalized.name)
      .map((entry) => fileIdText(entry.file_id));
    return {
      tag: {
        name: textColumn(row.name, "tag name"),
        displayName: textColumn(row.display_name, "tag display name"),
      },
      fileIds,
    };
  }
}
