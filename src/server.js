import "dotenv/config";
import { app } from "./app.js";
import { db } from "./config/db.js";
import { sendPendingMail } from "./services/mail.js";

if (!(process.env.JWT_SECRET?.length >= 32))
  throw new Error("Укажите JWT_SECRET длиной от 32 символов");
try {
  await db.$connect();
} catch (error) {
  const code = error.errorCode || error.code || error.name;
  console.error(
    code === "P1001"
      ? "PostgreSQL не отвечает. Проверьте адрес и порт в DATABASE_URL и запустите службу PostgreSQL."
      : "Не удалось подключить PostgreSQL: " + code,
  );
  process.exit(1);
}

const port = Number(process.env.PORT || 3000);

const server = app.listen(port, process.env.HOST || "127.0.0.1");
server.on("listening", () => {
  const database = new URL(process.env.DATABASE_URL);
  console.log("StayHere: http://127.0.0.1:" + port);
  console.log(
    `PostgreSQL: ${database.hostname}:${database.port || "5432"}${database.pathname}; mail: ${process.env.MAIL_MODE || "preview"}`,
  );
  deliverMail();
  setInterval(deliverMail, 5000).unref();
});
server.on("error", async (error) => {
  console.error(
    error.code === "EADDRINUSE"
      ? "Порт " +
          port +
          " занят. Остановите предыдущий StayHere или задайте STAYHERE_PORT."
      : error.message,
  );
  await db.$disconnect();
  process.exit(1);
});
function deliverMail() {
  sendPendingMail().catch((error) =>
    console.error("Очередь писем:", error.code || error.name),
  );
}
