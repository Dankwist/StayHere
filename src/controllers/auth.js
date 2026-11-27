import { z } from "zod";
import { loginUser, registerUser } from "../services/auth.js";

const credentials = z
  .object({
    email: z
      .email()
      .max(254)
      .transform((value) => value.toLowerCase()),
    password: z
      .string()
      .min(8)
      .refine((value) => Buffer.byteLength(value) <= 72),
  })
  .strict();

const registration = credentials.extend({ name: z.string().trim().min(1).max(80) });

export async function register(req, res) {
  res.status(201).json(await registerUser(registration.parse(req.body)));
}

export async function login(req, res) {
  res.json(await loginUser(credentials.parse(req.body)));
}
