import "./setup.mjs";
import EmbeddedPostgres from "embedded-postgres";
import { resolve } from "node:path";
import { existsSync, mkdirSync } from "node:fs";
const directory = resolve(".data", "postgres"),
  port = Number(process.env.PG_LOCAL_PORT || 55437);
mkdirSync(".data", { recursive: true, mode: 0o700 });
const server = new EmbeddedPostgres({
  databaseDir: directory,
  user: "gram",
  password: process.env.DB_PASSWORD,
  port,
  authMethod: "scram-sha-256",
  autoRehydrateSymlinks: true,
  initdbFlags: ["--locale=C", "--encoding=UTF8"],
  postgresFlags: ["-h", "127.0.0.1", "-c", "unix_socket_directories="],
  onLog: (msg) => {
    if (/ERROR|FATAL/.test(msg)) console.warn(msg);
  },
});
if (!existsSync(directory + "/PG_VERSION")) await server.initialise();
await server.start();
process.env.DATABASE_URL =
  "postgresql://gram:" +
  encodeURIComponent(process.env.DB_PASSWORD) +
  "@127.0.0.1:" +
  port +
  "/postgres";
try {
  if (process.argv[2] === "admin") {
    await import("./admin.mjs");
    await server.stop();
  } else {
    const { stop } = await import("../server/main.mjs");
    for (const sig of ["SIGINT", "SIGTERM"])
      process.once(sig, async () => {
        await stop();
        await server.stop();
        process.exit();
      });
  }
} catch (e) {
  await server.stop();
  throw e;
}
