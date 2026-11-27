import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../errors/http.js";
import {
  createBooking,
  payDemo,
  paidBooking,
  queueVoucher,
  readProfile,
  spinReward,
} from "../services/bookings.js";
import { ticketQr, voucher } from "../services/voucher.js";

import { beginEpay, verifyEpay } from "../services/epay.js";

export const bookings = Router();
bookings.use(requireAuth);
const date = z.iso.date().transform((value) => new Date(value));
const input = z
  .object({
    roomId: z.number().int().positive(),
    guests: z.number().int().positive(),
    checkIn: date,
    checkOut: date,
  })
  .strict();

bookings.post("/", async (req, res) => {
  res.status(201).json(await createBooking(req.user.id, input.parse(req.body)));
});

bookings.post("/:id/checkout", beginEpay);
bookings.post("/:id/verify-payment", verifyEpay);

bookings.post("/:id/pay-demo", async (req, res) => {
  res.json(await payDemo(req.user.id, req.params.id));
});

bookings.post("/:id/reward", async (req, res) => {
  res
    .set("Cache-Control", "no-store")
    .json(await spinReward(req.user.id, req.params.id));
});

bookings.get("/:id/qr", async (req, res) => {
  const booking = await paidBooking(req.user.id, req.params.id);
  const qr = await ticketQr(booking.ticket);
  res.set("Cache-Control", "no-store").json({
    image: "data:image/png;base64," + qr.toString("base64"),
  });
});

bookings.get("/:id/voucher", async (req, res) => {
  const booking = await paidBooking(req.user.id, req.params.id);
  const { pdf } = await voucher(booking);
  res.set("Cache-Control", "no-store").attachment("voucher.pdf").send(pdf);
});

bookings.post("/:id/send-voucher", async (req, res) => {
  if (process.env.MAIL_MODE !== "smtp") {
    throw new HttpError(409, "Live email delivery is disabled.");
  }
  const booking = await paidBooking(req.user.id, req.params.id);
  const queued = await queueVoucher(booking.id);
  res.status(queued ? 202 : 200).json({ queued });
});

export async function profile(req, res) {
  res.set("Cache-Control", "no-store").json(await readProfile(req.user));
}
