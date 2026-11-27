import { db } from "../config/db.js";

export async function checkHealth() {
  try {
    await db.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
