import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../config/db.js";
import { HttpError } from "../errors/http.js";

function issueToken(id) {
  return jwt.sign({}, process.env.JWT_SECRET, {
    subject: id,
    algorithm: "HS256",
    expiresIn: "2h",
  });
}

export async function registerUser({ email, name, password }) {
  const user = await db.user.create({
    data: { email, name, passwordHash: await bcrypt.hash(password, 12) },
    select: { id: true, email: true, name: true, role: true },
  });
  return { ...user, accessToken: issueToken(user.id) };
}

export async function loginUser({ email, password }) {
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, "Incorrect email or password.");
  }
  return { accessToken: issueToken(user.id) };
}
