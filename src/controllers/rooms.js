import { z } from "zod";
import {
  changeRoom,
  createRoom,
  listCategories,
  listRooms,
  readRoom,
  removeRoom,
} from "../services/rooms.js";
import { readRoomPhoto, saveRoomPhoto } from "../services/room-photo.js";

const numericId = z.coerce.number().int().positive().max(2147483647);
const fields = z
  .object({
    number: z.string().trim().min(1).max(12),
    capacity: z.number().int().min(1).max(20),
    nightlyKzt: z.number().int().min(1).max(1000000),
    categoryId: z.number().int().positive().max(2147483647),
  })
  .strict();
const changes = fields.partial().refine((value) => Object.keys(value).length > 0);
const filters = z
  .object({
    categoryId: numericId.optional(),
    guests: z.coerce.number().int().min(1).max(20).optional(),
    maxPrice: z.coerce.number().int().min(1).max(1000000).optional(),
  })
  .strict();
const roomId = (req) => numericId.parse(req.params.id);

export const getRooms = async (req, res) =>
  res.json(await listRooms(filters.parse(req.query)));
export const getCategories = async (req, res) => res.json(await listCategories());
export const getRoom = async (req, res) => res.json(await readRoom(roomId(req)));
export const addRoom = async (req, res) =>
  res.status(201).json(await createRoom(fields.parse(req.body)));
export const editRoom = async (req, res) =>
  res.json(await changeRoom(roomId(req), changes.parse(req.body)));
export const deleteRoom = async (req, res) => res.json(await removeRoom(roomId(req)));

export async function getPhoto(req, res) {
  const photo = await readRoomPhoto(roomId(req));
  res.set(
    "Cache-Control",
    req.query.v === photo.version ? "public, max-age=31536000, immutable" : "no-cache",
  );
  res.type("webp").send(Buffer.from(photo.content));
}

export async function uploadPhoto(req, res) {
  res.json(
    await saveRoomPhoto(roomId(req), req.body, req.get("Content-Type")?.split(";")[0]),
  );
}
