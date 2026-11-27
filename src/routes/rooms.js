import { Router, raw } from "express";
import {
  addRoom,
  deleteRoom,
  editRoom,
  getPhoto,
  getRoom,
  getRooms,
  uploadPhoto,
} from "../controllers/rooms.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { photoLimit, photoTypes } from "../services/room-photo.js";

export const rooms = Router();
const admin = [requireAuth, requireRole("admin")];
const imageBody = raw({ type: photoTypes, limit: photoLimit, inflate: false });

rooms.get("/", getRooms);
rooms.get("/:id", getRoom);
rooms.get("/:id/photo", getPhoto);
rooms.post("/", ...admin, addRoom);
rooms.patch("/:id", ...admin, editRoom);
rooms.delete("/:id", ...admin, deleteRoom);
rooms.put("/:id/photo", ...admin, imageBody, uploadPhoto);
