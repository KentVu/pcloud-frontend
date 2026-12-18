import Fastify from "fastify";
import type { PCloudAdapter } from "./pcloud.js";
import type { TagStore } from "./tags.js";

type AppOptions = {
  pcloud: Pick<PCloudAdapter, "listFolder">;
  frontendOrigin: string;
  tags?: Pick<TagStore, "attach" | "detach" | "listForFile" | "findFiles">;
};

function tagFailure(error: unknown): { statusCode: number; error: string } {
  const message = error instanceof Error ? error.message : "Unable to update tags";
  const statusCode =
    message === "Invalid file ID" || message === "Invalid tag name" ? 400 : 500;
  return { statusCode, error: message };
}

export function createApp(options: AppOptions) {
  const { pcloud, frontendOrigin, tags } = options;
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
        .header("access-control-allow-methods", "GET, POST, DELETE, OPTIONS")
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

  app.get<{ Params: { fileId: string } }>(
    "/files/:fileId/tags",
    async (request, reply) => {
      if (!tags) {
        return reply.code(500).send({ error: "Tag store is not configured" });
      }

      try {
        return {
          fileId: request.params.fileId,
          tags: tags.listForFile(request.params.fileId),
        };
      } catch (error) {
        const failure = tagFailure(error);
        return reply.code(failure.statusCode).send({ error: failure.error });
      }
    },
  );

  app.post<{ Params: { fileId: string }; Body: { name?: unknown } }>(
    "/files/:fileId/tags",
    async (request, reply) => {
      if (!tags) {
        return reply.code(500).send({ error: "Tag store is not configured" });
      }
      if (typeof request.body?.name !== "string") {
        return reply.code(400).send({ error: "Invalid tag name" });
      }

      try {
        return {
          fileId: request.params.fileId,
          tags: tags.attach(request.params.fileId, request.body.name),
        };
      } catch (error) {
        const failure = tagFailure(error);
        return reply.code(failure.statusCode).send({ error: failure.error });
      }
    },
  );

  app.delete<{ Params: { fileId: string }; Querystring: { name?: string } }>(
    "/files/:fileId/tags",
    async (request, reply) => {
      if (!tags) {
        return reply.code(500).send({ error: "Tag store is not configured" });
      }
      if (typeof request.query.name !== "string") {
        return reply.code(400).send({ error: "Invalid tag name" });
      }

      try {
        return {
          fileId: request.params.fileId,
          tags: tags.detach(request.params.fileId, request.query.name),
        };
      } catch (error) {
        const failure = tagFailure(error);
        return reply.code(failure.statusCode).send({ error: failure.error });
      }
    },
  );

  app.get<{ Querystring: { name?: string } }>(
    "/tags/files",
    async (request, reply) => {
      if (!tags) {
        return reply.code(500).send({ error: "Tag store is not configured" });
      }
      if (typeof request.query.name !== "string") {
        return reply.code(400).send({ error: "Invalid tag name" });
      }

      try {
        const result = tags.findFiles(request.query.name);
        return {
          name: result.tag?.name ?? request.query.name,
          displayName: result.tag?.displayName ?? null,
          fileIds: result.fileIds,
        };
      } catch (error) {
        const failure = tagFailure(error);
        return reply.code(failure.statusCode).send({ error: failure.error });
      }
    },
  );

  return app;
}
