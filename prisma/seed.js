import { db } from "../src/config/db.js";
import bcrypt from "bcryptjs";

try {
  for (const [name, number, capacity, nightlyKzt] of [
    ["Стандарт", "101", 2, 18000],
    ["Семейный", "205", 4, 32000],
    ["Люкс", "301", 2, 45000],
  ]) {
    const category = await db.category.upsert({
      where: { name },
      create: { name },
      update: {},
    });
    await db.room.upsert({
      where: { number },
      create: { number, capacity, nightlyKzt, categoryId: category.id },
      update: {},
    });
  }
  if (
    !process.argv.includes("--catalog-only") &&
    process.env.ADMIN_EMAIL &&
    process.env.ADMIN_PASSWORD
  ) {
    const email = process.env.ADMIN_EMAIL.toLowerCase();
    if (process.env.ADMIN_PASSWORD.length < 12)
      throw new Error("Пароль администратора должен содержать минимум 12 символов");
    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
    await db.user.upsert({
      where: { email },
      create: { name: "Администратор", email, passwordHash, role: "admin" },
      update: { role: "admin", passwordHash },
    });
  }
} finally {
  await db.$disconnect();
}
