import { db } from "../config/db.js";
import { HttpError } from "../errors/http.js";
import { hotelToday } from "../../shared/calendar.js";

export async function readGuestbook() {
  const entries = await db.booking.findMany({
    where: { reviewAt: { not: null }, status: "paid" },
    orderBy: [{ reviewAt: "desc" }, { id: "desc" }],
    take: 12,
    select: {
      reviewText: true,
      categoryName: true,
      reviewAt: true,
      checkOut: true,
      user: { select: { name: true } },
    },
  });
  return entries.map((entry) => ({
    text: entry.reviewText,
    category: entry.categoryName,
    author: entry.user.name.trim().split(/\s+/)[0],
    date: entry.reviewAt,
    kind:
      entry.checkOut.toISOString().slice(0, 10) <= hotelToday(entry.reviewAt)
        ? "stay"
        : "booking",
  }));
}

export async function updateReview(bookingId, userId, text) {
  const result = await db.booking.updateMany({
    where: {
      id: bookingId,
      userId: userId,
      status: "paid",
    },
    data: { reviewText: text, reviewAt: new Date() },
  });
  if (!result.count) throw new HttpError(404, "A confirmed reservation was not found.");
  return { text };
}
