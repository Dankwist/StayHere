import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import "dotenv/config";

if (!process.env.DATABASE_URL || (process.env.JWT_SECRET || "").length < 32) {
  console.error("Set DATABASE_URL and a JWT_SECRET of at least 32 characters.");
  process.exit(1);
}

const prisma = fileURLToPath(
  new URL("../node_modules/prisma/build/index.js", import.meta.url),
);
const migrate = spawnSync(process.execPath, [prisma, "migrate", "deploy"], {
  stdio: "inherit",
});
if (migrate.error) throw migrate.error;
if (migrate.status !== 0) process.exit(migrate.status ?? 1);

if (process.env.SEED_CATALOG === "1") {
  const seed = spawnSync(process.execPath, ["prisma/seed.js", "--catalog-only"], {
    stdio: "inherit",
  });
  if (seed.error) throw seed.error;
  if (seed.status !== 0) process.exit(seed.status ?? 1);
}

process.env.STAYHERE_WEB = "1";
process.env.HOST ||= process.env.RENDER ? "0.0.0.0" : "127.0.0.1";
if (process.env.RENDER_EXTERNAL_URL)
  process.env.PUBLIC_URL ||= process.env.RENDER_EXTERNAL_URL;
if (process.env.PUBLIC_URL) process.env.CLIENT_URL ||= process.env.PUBLIC_URL;
await import("../src/server.js");
