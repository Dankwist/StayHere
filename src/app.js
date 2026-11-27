import express from "express";
import { fileURLToPath } from "node:url";
import helmet from "helmet";
import cors from "cors";
import { ZodError } from "zod";
import { readTicket } from "./services/bookings.js";
import { auth } from "./routes/auth.js";
import { getCategories } from "./controllers/rooms.js";
import { requireAuth } from "./middleware/auth.js";
import { rooms } from "./routes/rooms.js";
import { bookings, profile } from "./routes/bookings.js";

import { checkHealth } from "./services/health.js";

import { epayCallback, epayReady } from "./services/epay.js";
import { guestbook } from "./routes/guestbook.js";

export const app = express();
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
const origins = new Set(
  [process.env.CLIENT_URL, ...(process.env.CORS_ORIGINS || "").split(",")]
    .filter(Boolean)
    .map((value) => value.trim()),
);
app.use(
  cors({
    origin: (origin, done) => done(null, Boolean(origin && origins.has(origin))),
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "script-src": ["'self'", "https://test-epay.epayment.kz"],
        "upgrade-insecure-requests": null,
      },
    },
  }),
);
app.use(express.json({ limit: "32kb" }));
app.post("/api/payments/epay/callback", epayCallback);
app.use("/api/auth", auth);
app.get("/api/health", async (req, res) => {
  const ready = await checkHealth();
  res
    .set("Cache-Control", "no-store")
    .status(ready ? 200 : 503)
    .json({ status: ready ? "ok" : "unavailable", database: ready ? "up" : "down" });
});
app.use("/api/guestbook", guestbook);
app.get("/api/payment-options", (req, res) => {
  const enabled = epayReady();
  res.set("Cache-Control", "no-store").json({
    mode: enabled ? "epay" : "unavailable",
    sandbox: enabled,
  });
});
app.get("/api/profile", requireAuth, profile);
app.get("/api/categories", getCategories);
app.use("/api/rooms", rooms);
app.use("/api/bookings", bookings);
app.get("/api/tickets/:ticket", async (req, res) => {
  res.set("Cache-Control", "no-store").json(await readTicket(req.params.ticket));
});
if (process.env.STAYHERE_WEB === "1") {
  const web = fileURLToPath(new URL("../client/dist/", import.meta.url));
  app.use(express.static(web, { index: false }));
  app.get(["/", "/account", "/rooms/:id", "/rooms/:id/tour"], (req, res) => {
    res.set("Cache-Control", "no-cache").sendFile("index.html", { root: web });
  });
}
app.use((req, res) => res.status(404).json({ error: "Page not found." }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed")
    return res.status(400).json({ error: "Invalid JSON." });
  if (error.type === "entity.too.large")
    return res.status(413).json({ error: "Request body is too large." });
  if (error instanceof ZodError)
    return res.status(400).json({
      error: "Please check the form fields.",
      fields: error.issues.map((i) => i.path.join(".")),
    });
  const known = {
    P2002: [409, "This record already exists."],
    P2003: [409, "This change conflicts with an existing record."],
    P2025: [404, "Record not found."],
  };
  const [status, message] = known[error.code] || [error.status || 500, error.message];
  if (status >= 500) console.error(error.name, error.code || "internal");
  res.status(status).json({
    error: status >= 500 ? "The server could not complete the request." : message,
  });
});
