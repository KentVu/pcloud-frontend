import Fastify from "fastify";
import type { PCloudAdapter } from "./pcloud.js";
import type { TagStore } from "./tags.js";

type AppOptions = {
  pcloud: Pick<PCloudAdapter, "listFolder">;
  frontendOrigin: string;
  tags?: Pick<TagStore, "attach" | "detach" | "listForFile" | "findFiles">;
};

export function createApp(options: AppOptions) {
  const { pcloud, frontendOrigin } = options;
  const parsedOrigin = new URL(frontendOrigin);
  if (
    parsedOrigin.origin !== frontendOrigin ||
    !["http:", "https:"].includes(parsedOrigin.protocol)
  ) {
    throw new Error("Invalid frontend origin");
  }

  const app = Fastify();
  app.addHook("onRequest", async (request, reply) => {
    const origin = request.headers.origin;
    if (origin === frontendOrigin) {
      reply.header("access-control-allow-origin", frontendOrigin);
      reply.header("vary", "Origin");
    }

    if (request.method === "OPTIONS") {
      if (origin !== frontendOrigin) {
        return reply.code(403).send({ error: "Origin not allowed" });
      }
      return reply
        .header("access-control-allow-methods", "GET, OPTIONS")
        .header("access-control-allow-headers", "content-type")
        .code(204)
        .send();
    }
  });

  app.get<{ Params: { folderId: string } }>(
    "/folders/:folderId",
    async (request, reply) => {
      const { folderId } = request.params;
      if (!/^(0|[1-9]\d*)$/.test(folderId)) {
        return reply.code(400).send({ error: "Invalid folder ID" });
      }

      try {
        return await pcloud.listFolder(folderId);
      } catch (error) {
        return reply.code(502).send({
          error:
            error instanceof Error
              ? error.message
              : "Unable to list pCloud folder",
        });
      }
    },
  );

  return app;
}
