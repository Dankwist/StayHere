import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { readGuestbook, updateReview } from "../services/guestbook.js";

export const guestbook = Router();
const review = z.object({ text: z.string().trim().min(8).max(500) }).strict();

guestbook.get("/", async (req, res) => {
  res.set("Cache-Control", "no-store").json(await readGuestbook());
});

guestbook.put("/:bookingId", requireAuth, async (req, res) => {
  const { text } = review.parse(req.body);
  res.json(await updateReview(req.params.bookingId, req.user.id, text));
});
