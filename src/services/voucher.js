import { existsSync } from "node:fs";
import QRCode from "qrcode";
import PDFDocument from "pdfkit";
import { rewards } from "../../shared/rewards.js";

export function ticketQr(ticket) {
  const origin =
    process.env.PUBLIC_URL || "http://127.0.0.1:" + (process.env.PORT || 3000);
  const url = new URL("/api/tickets/" + ticket, origin).href;
  return QRCode.toBuffer(url, {
    width: 360,
    margin: 4,
    errorCorrectionLevel: "M",
  });
}

export async function voucher(booking) {
  const qr = await ticketQr(booking.ticket);
  const doc = new PDFDocument({ size: "A4", margin: 54 });
  const chunks = [];
  const finished = new Promise((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  const font = [process.env.PDF_FONT, "C:/Windows/Fonts/arial.ttf"].find(
    (path) => path && existsSync(path),
  );
  doc
    .font(font || "Helvetica")
    .fillColor("#163c42")
    .fontSize(24)
    .text("StayHere | Booking confirmation");
  doc
    .moveDown()
    .fontSize(12)
    .text(
      booking.paymentRef?.startsWith("epay-test:")
        ? "Halyk ePay sandbox | KZT - No money charged"
        : booking.paymentRef
          ? "Online payment | KZT"
          : "Demo payment | KZT",
    );
  doc.moveDown().text("Reservation: " + booking.id);
  doc.text("Guest: " + booking.user.name);
  doc.text(
    "Room: " +
      booking.roomNumber +
      "   |   " +
      ({ Стандарт: "Classic", Семейный: "Family", Люкс: "Suite" }[
        booking.categoryName
      ] || booking.categoryName),
  );
  doc.text("Arrival: " + booking.checkIn.toISOString().slice(0, 10));
  doc.text("Departure: " + booking.checkOut.toISOString().slice(0, 10));
  doc.text("Guests: " + booking.guests);
  doc
    .moveDown()
    .fontSize(18)
    .text("Paid: " + booking.totalKzt.toLocaleString("en-US") + " KZT");
  const reward = rewards.find(({ code }) => code === booking.rewardCode);
  if (reward)
    doc
      .moveDown()
      .fontSize(12)
      .text("Stay gift: " + reward.label);
  doc.moveDown().image(qr, { width: 145 });
  doc.moveDown().fontSize(11).text("Scan the QR code to verify your reservation.");
  doc.end();
  return { qr, pdf: await finished };
}
