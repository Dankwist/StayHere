import { mkdir, writeFile } from "node:fs/promises";
import { db } from "../config/db.js";
import { voucher } from "./voucher.js";
import { createMailTransport } from "./mail-transport.js";

let mail;

async function deliver(booking) {
  mail ||= createMailTransport();
  const { preview, transport, from } = mail;
  const { qr, pdf } = await voucher(booking);
  const date = (value) => value.toISOString().slice(0, 10);
  const demo = !booking.paymentRef || booking.paymentRef.startsWith("epay-test:");
  const text = [
    "Hello, " + booking.user.name + ",",
    "",
    demo
      ? "Your demo reservation is confirmed. No money was charged."
      : "Your payment is confirmed.",
    "Reservation: " + booking.id,
    "Room: " + booking.roomNumber,
    "Check-in: " + date(booking.checkIn),
    "Check-out: " + date(booking.checkOut),
    "Guests: " + booking.guests,
    "Total: " + booking.totalKzt.toLocaleString("en-US") + " KZT",
    "",
    "Your PDF voucher and QR code are attached.",
  ].join("\n");
  const result = await transport.sendMail({
    from,
    to: booking.user.email,
    messageId: "<" + booking.id + "@hotel.local>",
    subject: "Reservation for room " + booking.roomNumber + " confirmed",
    text,
    attachments: [
      { filename: "voucher.pdf", content: pdf, contentType: "application/pdf" },
      { filename: "ticket.png", content: qr, contentType: "image/png" },
    ],
  });
  if (!preview && !result.accepted?.length) {
    throw new Error("SMTP did not accept the recipient.");
  }
  if (preview) {
    await mkdir(".local/mail", { recursive: true });
    await writeFile(".local/mail/" + booking.id + ".eml", result.message);
  }
  return preview;
}

let running = false;

export async function sendPendingMail() {
  if (running) return;
  running = true;
  try {
    const due = {
      status: "paid",
      emailSentAt: null,
      mailNextTry: { lte: new Date() },
    };
    const batch = await db.booking.findMany({
      where: due,
      take: 10,
      include: { user: { select: { name: true, email: true } } },
    });
    for (const booking of batch) {
      const claim = await db.booking.updateMany({
        where: { id: booking.id, ...due },
        data: { mailNextTry: new Date(Date.now() + 120000) },
      });
      if (!claim.count) continue;
      try {
        const preview = await deliver(booking);
        const now = new Date();
        await db.booking.update({
          where: { id: booking.id },
          data: {
            ...(preview ? { emailPreviewAt: now } : { emailSentAt: now }),
            mailFailedAt: null,
            mailNextTry: null,
          },
        });
      } catch (error) {
        await db.booking.update({
          where: { id: booking.id },
          data: { mailFailedAt: new Date() },
        });
        console.error(
          "Ошибка отправки ваучера",
          booking.id,
          error.code || error.message,
        );
      }
    }
  } finally {
    running = false;
  }
}
