import jwt from "jsonwebtoken";
import { db } from "../config/db.js";
import { HttpError } from "../errors/http.js";

export async function requireAuth(req, res, next) {
  const token = req.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    throw new HttpError(401, "Please sign in.");
  }
  req.user = await db.user.findUnique({
    where: { id: claims.sub },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!req.user) throw new HttpError(401, "Account not found.");
  next();
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role)
      throw new HttpError(403, "Administrator access required.");
    next();
  };
}
