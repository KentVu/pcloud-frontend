import { homedir } from "node:os";
import { join } from "node:path";
import { createApp } from "./app.js";
import { loadPCloudConfig } from "./config.js";
import { PCloudAdapter } from "./pcloud.js";
import { TagStore } from "./tags.js";

function resolveDatabasePath(databasePath: string): string {
  if (databasePath.startsWith("~/")) {
    return join(homedir(), databasePath.slice(2));
  }
  return databasePath;
}

async function start(): Promise<void> {
  const config = await loadPCloudConfig(
    process.env.PCLOUD_CONFIG_PATH ?? "~/.pcloud.json",
  );
  const frontendOrigin =
    process.env.FRONTEND_ORIGIN ?? "http://127.0.0.1:5173";
  const port = Number(process.env.PORT ?? "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }

  const app = createApp({
    pcloud: new PCloudAdapter(config),
    frontendOrigin,
    tags: new TagStore(
      resolveDatabasePath(
        process.env.TAG_DATABASE_PATH ?? "~/.pcloud-tags.sqlite",
      ),
    ),
  });
  const address = await app.listen({ host: "127.0.0.1", port });
  console.log(`pCloud service listening at ${address}`);
}

start().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Server failed to start",
  );
  process.exitCode = 1;
});
