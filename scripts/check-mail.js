import "dotenv/config";
import { createMailTransport } from "../src/services/mail-transport.js";

try {
  const { preview, transport } = createMailTransport();
  if (preview) {
    console.log(
      "MAIL_MODE=preview: SMTP is off. Look for booking emails in .local/mail.",
    );
  } else {
    await transport.verify();
    console.log("SMTP connection and login are ready. No email was sent.");
  }
} catch (error) {
  console.error("SMTP:", error.code || error.message);
  process.exitCode = 1;
}
