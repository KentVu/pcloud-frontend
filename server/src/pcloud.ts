export class PCloudAdapter {
  constructor(_options: unknown) {}

  async listFolder(_folderId: string): Promise<never> {
    throw new Error("PCloudAdapter is not implemented");
  }
}
