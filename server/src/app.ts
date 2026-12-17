import Fastify from "fastify";
import type { PCloudAdapter } from "./pcloud.js";

type AppOptions = {
  pcloud: Pick<PCloudAdapter, "listFolder">;
  frontendOrigin: string;
};

export function createApp(_options: AppOptions) {
  return Fastify();
}
