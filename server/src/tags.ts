export type StoredTag = {
  name: string;
  displayName: string;
};

export type TagSearch = {
  tag: StoredTag | null;
  fileIds: string[];
};

export class TagStore {
  constructor(_filename: string) {}

  close(): void {}

  attach(_fileId: string, _displayName: string): StoredTag[] {
    return [];
  }

  attachAll(_fileId: string, _displayNames: readonly string[]): StoredTag[] {
    return [];
  }

  detach(_fileId: string, _name: string): StoredTag[] {
    return [];
  }

  listForFile(_fileId: string): StoredTag[] {
    return [];
  }

  findFiles(_name: string): TagSearch {
    return { tag: null, fileIds: [] };
  }
}
