import nodemailer from "nodemailer";

export function createMailTransport(env = process.env) {
  const mode = env.MAIL_MODE || "preview";
  if (mode === "preview") {
    return {
      preview: true,
      transport: nodemailer.createTransport({ streamTransport: true, buffer: true }),
      from: env.MAIL_FROM || "hotel@example.test",
    };
  }
  if (mode !== "smtp") throw new Error("MAIL_MODE must be preview or smtp.");

  const required = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"];
  const missing = required.filter((key) => !env[key]?.trim());
  if (missing.length) throw new Error("Missing .env fields: " + missing.join(", "));

  const port = Number(env.SMTP_PORT || 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT must be a valid port number.");
  }

  return {
    preview: false,
    from: env.MAIL_FROM,
    transport: nodemailer.createTransport({
      host: env.SMTP_HOST,
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 30000,
    }),
  };
}
