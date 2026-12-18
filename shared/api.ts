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

export type FileTagsResponse = {
  fileId: string;
  tags: Array<{ name: string; displayName: string }>;
};

export type TagFilesResponse = {
  name: string;
  displayName: string | null;
  fileIds: string[];
};
