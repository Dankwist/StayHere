import { randomBytes, randomInt } from "node:crypto";
import { db } from "../config/db.js";
import { HttpError } from "../errors/http.js";

import { rewards } from "../../shared/rewards.js";
import { countNights, hotelToday } from "../../shared/calendar.js";

export const profileFields = {
  id: true,
  roomId: true,
  roomNumber: true,
  categoryName: true,
  guests: true,
  checkIn: true,
  checkOut: true,
  totalKzt: true,
  status: true,
  paidAt: true,
  createdAt: true,
  expiresAt: true,
  reviewText: true,
  rewardCode: true,
  emailSentAt: true,
  emailPreviewAt: true,
  mailFailedAt: true,
  mailNextTry: true,
};

export function createBooking(userId, { roomId, checkIn, checkOut, guests }) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Room" WHERE id = ${roomId} FOR UPDATE`;
    const room = await tx.room.findUniqueOrThrow({
      where: { id: roomId },
      include: { category: true },
    });
    const nights = countNights(checkIn.toISOString(), checkOut.toISOString());
    if (checkIn < new Date(hotelToday()) || nights < 1 || nights > 90) {
      throw new HttpError(
        400,
        "Choose a stay of 1 to 90 nights starting today or later.",
      );
    }
    if (guests > room.capacity)
      throw new HttpError(400, "The number of guests exceeds the room capacity.");
    await tx.booking.updateMany({
      where: { roomId, status: "pending", expiresAt: { lte: new Date() } },
      data: { status: "cancelled" },
    });
    const overlap = await tx.booking.findFirst({
      where: {
        roomId,
        status: { in: ["pending", "paid"] },
        checkIn: { lt: checkOut },
        checkOut: { gt: checkIn },
      },
    });
    if (overlap)
      throw new HttpError(409, "This room is already reserved for those dates.");
    return tx.booking.create({
      data: {
        expiresAt: new Date(
          Date.now() + (process.env.PAYMENT_MODE === "demo" ? 15 : 60) * 60000,
        ),
        userId,
        roomId,
        checkIn,
        checkOut,
        guests,
        totalKzt: nights * room.nightlyKzt,
        roomNumber: room.number,
        categoryName: room.category.name,
      },
      select: profileFields,
    });
  });
}

export async function payDemo(userId, id) {
  if (process.env.PAYMENT_MODE !== "demo" || process.env.NODE_ENV !== "test") {
    throw new HttpError(403, "Demo payments are disabled.");
  }
  await db.booking.updateMany({
    where: { id, userId, status: "pending", expiresAt: { gt: new Date() } },
    data: {
      status: "paid",
      paidAt: new Date(),
      ticket: randomBytes(24).toString("hex"),
      mailNextTry: new Date(),
    },
  });
  const booking = await db.booking.findFirstOrThrow({
    where: { id, userId },
    select: profileFields,
  });
  if (booking.status !== "paid")
    throw new HttpError(409, "This reservation has expired or was cancelled.");
  return booking;
}

export async function spinReward(userId, id) {
  const booking = await db.booking.findFirstOrThrow({
    where: { id, userId },
    select: { status: true, rewardCode: true },
  });
  if (booking.status !== "paid") {
    throw new HttpError(409, "Confirm your booking before spinning the wheel.");
  }
  if (booking.rewardCode) return { rewardCode: booking.rewardCode };

  const { code } = rewards[randomInt(rewards.length)];
  await db.booking.updateMany({
    where: { id, userId, status: "paid", rewardCode: null },
    data: { rewardCode: code },
  });
  return db.booking.findFirstOrThrow({
    where: { id, userId },
    select: { rewardCode: true },
  });
}

export async function paidBooking(userId, id) {
  const booking = await db.booking.findFirstOrThrow({
    where: { id: id, userId: userId },
    include: { user: { select: { name: true } } },
  });
  if (booking.status !== "paid" || !booking.ticket) {
    throw new HttpError(409, "Your voucher is available after payment.");
  }
  return booking;
}

export async function queueVoucher(id) {
  const queued = await db.booking.updateMany({
    where: { id, emailSentAt: null, mailNextTry: null },
    data: { mailNextTry: new Date(), mailFailedAt: null },
  });
  return Boolean(queued.count);
}

export async function readProfile(user) {
  const bookings = await db.booking.findMany({
    where: { userId: user.id, status: "paid" },
    select: profileFields,
    orderBy: { paidAt: "desc" },
  });
  const pending = await db.booking.findMany({
    where: {
      userId: user.id,
      status: "pending",
      expiresAt: { gt: new Date() },
    },
    select: { ...profileFields, epayInvoiceId: true },
    orderBy: { createdAt: "desc" },
  });
  return {
    user,
    bookings,
    pending: pending.map(({ epayInvoiceId, ...booking }) => ({
      ...booking,
      paymentStarted: Boolean(epayInvoiceId),
    })),
    liveMail: process.env.MAIL_MODE === "smtp",
  };
}

export function readTicket(ticket) {
  return db.booking.findFirstOrThrow({
    where: { ticket, status: "paid" },
    select: { status: true, roomNumber: true, checkIn: true, checkOut: true },
  });
}
