import { Router } from "express";
import rateLimit from "express-rate-limit";
import { login, register } from "../controllers/auth.js";

export const auth = Router();
auth.use(
  rateLimit({
    windowMs: 60000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Please try again in one minute." },
  }),
);
auth.post("/register", register);
auth.post("/login", login);
