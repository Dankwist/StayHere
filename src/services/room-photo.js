import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { db } from "../config/db.js";
import { HttpError } from "../errors/http.js";

export const photoLimit = 3 * 1024 * 1024;
export const photoTypes = ["image/jpeg", "image/png", "image/webp"];
const formats = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" };

export async function normalizePhoto(body, type) {
  if (!photoTypes.includes(type)) throw new HttpError(415, "Use JPEG, PNG or WebP.");
  if (!Buffer.isBuffer(body) || !body.length)
    throw new HttpError(400, "Choose an image.");
  if (body.length > photoLimit) throw new HttpError(413, "The image exceeds 3 MB.");
  try {
    const input = sharp(body, { limitInputPixels: 16000000, failOn: "warning" });
    const { format, pages } = await input.metadata();
    if (format !== formats[type] || (pages && pages > 1))
      throw new Error("Invalid format");
    return await input
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer();
  } catch {
    throw new HttpError(
      400,
      "The file is not a valid still image of up to 16 megapixels.",
    );
  }
}

export async function saveRoomPhoto(roomId, content, type) {
  await db.room.findUniqueOrThrow({ where: { id: roomId }, select: { id: true } });
  const photo = { content: await normalizePhoto(content, type), version: randomUUID() };
  await db.roomPhoto.upsert({
    where: { roomId },
    create: { roomId, ...photo },
    update: photo,
  });
  return { imageUrl: roomPhotoUrl(roomId, photo.version) };
}

export function roomPhotoUrl(id, version) {
  return version ? `/api/rooms/${id}/photo?v=${version}` : null;
}

export function readRoomPhoto(roomId) {
  return db.roomPhoto.findUniqueOrThrow({ where: { roomId } });
}
