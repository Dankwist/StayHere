import { randomBytes } from "node:crypto";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  unlinkSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";
import { parse } from "dotenv";

const root = resolve(".local");
const data = join(root, "pgdata");
const bin = process.env.PG_BIN || "C:/Program Files/PostgreSQL/18/bin";
const port = 55439;
const envText = existsSync(".env") ? readFileSync(".env", "utf8") : "";
const config = parse(envText);
const databaseUrl = process.env.DATABASE_URL || config.DATABASE_URL;
const target = databaseUrl ? new URL(databaseUrl) : null;
const usesProjectDatabase =
  !target ||
  (["postgresql:", "postgres:"].includes(target.protocol) &&
    ["127.0.0.1", "localhost"].includes(target.hostname) &&
    target.port === String(port) &&
    target.username === "hotel" &&
    target.pathname === "/postgres");

if (!usesProjectDatabase) {
  if (process.argv.includes("--if-project")) process.exit(0);
  console.error("Свой PostgreSQL уже задан в DATABASE_URL. Запустите npm run hotel.");
  process.exit(1);
}

const newCluster = !existsSync(join(data, "PG_VERSION"));
if (!newCluster && !target?.password) {
  console.error(
    "Не найден пароль существующей базы проекта. Восстановите DATABASE_URL в .env.",
  );
  process.exit(1);
}
const password = target
  ? decodeURIComponent(target.password)
  : randomBytes(24).toString("hex");

function run(name, args, allowFailure = false) {
  const executable = join(bin, name + ".exe");
  if (!existsSync(executable)) {
    throw new Error(
      "Не найдена утилита PostgreSQL. Укажите путь к папке bin в PG_BIN.",
    );
  }
  const result = spawnSync(executable, args, {
    stdio: allowFailure ? "ignore" : "inherit",
    windowsHide: true,
  });
  if (result.error || (!allowFailure && result.status !== 0)) {
    throw new Error(
      "PostgreSQL: " + name + ": " + (result.error?.message || result.status),
    );
  }
  return result.status;
}
try {
  mkdirSync(root, { recursive: true });
  if (newCluster) {
    const passfile = join(root, "init-password");
    writeFileSync(passfile, password, { flag: "wx" });
    try {
      run("initdb", [
        "-D",
        data,
        "-U",
        "hotel",
        "--pwfile=" + passfile,
        "--auth=scram-sha-256",
        "--locale=C",
        "--encoding=UTF8",
      ]);
    } finally {
      unlinkSync(passfile);
    }
  }
  const settings = {
    DATABASE_URL:
      target?.href ||
      "postgresql://hotel:" +
        encodeURIComponent(password) +
        "@127.0.0.1:" +
        port +
        "/postgres",
    JWT_SECRET: randomBytes(48).toString("hex"),
    PAYMENT_MODE: "epay",
    MAIL_MODE: "preview",
    MAIL_FROM: "hotel@example.test",
    PDF_FONT: "C:/Windows/Fonts/arial.ttf",
  };
  const missing = Object.entries(settings).filter(([key]) => !config[key]);
  if (missing.length)
    writeFileSync(
      ".env",
      envText + "\n" + missing.map(([k, v]) => k + "=" + v).join("\n") + "\n",
    );
  if (run("pg_ctl", ["status", "-D", data], true) !== 0) {
    if (run("pg_isready", ["-q", "-h", "127.0.0.1", "-p", String(port)], true) === 0) {
      console.error("Порт 55439 занят другим PostgreSQL. Проверьте DATABASE_URL.");
      process.exit(1);
    }
    console.log("Запускаем PostgreSQL проекта на 127.0.0.1:55439…");
    run("pg_ctl", [
      "start",
      "-w",
      "-D",
      data,
      "-l",
      join(root, "postgres.log"),
      "-o",
      "-h 127.0.0.1 -p " + port,
    ]);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
