import { db } from "../config/db.js";
import { roomPhotoUrl } from "./room-photo.js";

const related = { category: true, photo: { select: { version: true } } };

function publicRoom({ photo, ...room }) {
  return { ...room, imageUrl: roomPhotoUrl(room.id, photo?.version) };
}

export async function listRooms({ categoryId, guests, maxPrice }) {
  const rooms = await db.room.findMany({
    where: {
      categoryId,
      capacity: guests ? { gte: guests } : undefined,
      nightlyKzt: maxPrice ? { lte: maxPrice } : undefined,
    },
    include: related,
    orderBy: { number: "asc" },
  });
  return rooms.map(publicRoom);
}

export async function readRoom(id) {
  return publicRoom(
    await db.room.findUniqueOrThrow({ where: { id }, include: related }),
  );
}

export async function createRoom(data) {
  return publicRoom(await db.room.create({ data, include: related }));
}

export async function changeRoom(id, data) {
  return publicRoom(await db.room.update({ where: { id }, data, include: related }));
}

export async function removeRoom(id) {
  await db.room.delete({ where: { id } });
  return { id };
}

export function listCategories() {
  return db.category.findMany({ orderBy: { id: "asc" } });
}
