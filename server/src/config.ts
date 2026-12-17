export type PCloudConfig = {
  authToken: string;
  baseUrl: string;
};

export async function loadPCloudConfig(
  _configPath: string = "~/.pcloud.json",
): Promise<PCloudConfig> {
  throw new Error("not implemented");
}
