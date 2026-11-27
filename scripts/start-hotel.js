import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

const root = fileURLToPath(new URL("../", import.meta.url));
const vite = fileURLToPath(
  new URL("../client/node_modules/vite/bin/vite.js", import.meta.url),
);
const client = fileURLToPath(new URL("../client/", import.meta.url));
const migration = fileURLToPath(
  new URL("../node_modules/prisma/build/index.js", import.meta.url),
);

const localDb = fileURLToPath(new URL("./local-db.js", import.meta.url));
const generated = new URL("../generated/prisma/schema.prisma", import.meta.url);
const schema = new URL("../prisma/schema.prisma", import.meta.url);
const readSchema = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const needsClient =
  !existsSync(generated) || readSchema(generated) !== readSchema(schema);

for (const [file, args, cwd] of [
  [localDb, ["--if-project"], root],
  ...(needsClient ? [[migration, ["generate"], root]] : []),
  [migration, ["migrate", "deploy"], root],
  [vite, ["build"], client],
]) {
  const result = spawnSync(process.execPath, [file, ...args], {
    cwd,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

config({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

process.env.STAYHERE_WEB = "1";
process.env.PORT = process.env.STAYHERE_PORT || "5180";
const localOrigin = "http://127.0.0.1:" + process.env.PORT;
if (!process.env.PUBLIC_URL || process.env.PUBLIC_URL === "http://localhost:3000") {
  process.env.PUBLIC_URL = localOrigin;
}
if (!process.env.CLIENT_URL || process.env.CLIENT_URL === "http://localhost:5173") {
  process.env.CLIENT_URL = process.env.PUBLIC_URL;
}
await import("../src/server.js");
