import { randomUUID } from "node:crypto";
import { rm, readFile } from "node:fs/promises";
import jwt from "jsonwebtoken";
import sharp from "sharp";
import request from "supertest";

if (
  !process.env.TEST_DATABASE_URL ||
  !/_test$/.test(new URL(process.env.TEST_DATABASE_URL).pathname)
) {
  throw new Error("Set TEST_DATABASE_URL to an isolated database ending in _test.");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
const { app } = await import("../src/app.js");
const { db } = await import("../src/config/db.js");
const { sendPendingMail } = await import("../src/services/mail.js");
const api = request(app);
const tag = randomUUID().slice(0, 8);
const password = "Coursework-testing-123";
const guestEmail = `${tag}@example.test`;
let category;
let room;
let guest;
let admin;
let guestId;
let adminId;
let bookingId;
const auth = (id) =>
  `Bearer ${jwt.sign({}, process.env.JWT_SECRET, { subject: id, algorithm: "HS256" })}`;
const newRoom = (number) => ({
  number,
  capacity: 2,
  nightlyKzt: 25000,
  categoryId: category.id,
});
const day = (offset) =>
  new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

beforeAll(async () => {
  const registered = await api
    .post("/api/auth/register")
    .send({ email: guestEmail, name: "Guest", password })
    .expect(201);
  guestId = registered.body.id;
  guest = auth(guestId);
  const staff = await db.user.create({
    data: {
      email: `staff-${guestEmail}`,
      name: "Staff",
      role: "admin",
      passwordHash: "unused",
    },
  });
  adminId = staff.id;
  admin = auth(adminId);
  category = await db.category.create({ data: { name: `Fixture ${tag}` } });
  room = await db.room.create({ data: newRoom(tag) });
});

afterAll(async () => {
  try {
    if (room) await db.booking.deleteMany({ where: { roomId: room.id } });
    if (category) {
      await db.room.deleteMany({ where: { categoryId: category.id } });
      await db.category.delete({ where: { id: category.id } });
    }
    await db.user.deleteMany({
      where: { id: { in: [guestId, adminId].filter(Boolean) } },
    });
    if (bookingId) await rm(`.local/mail/${bookingId}.eml`, { force: true });
  } finally {
    await db.$disconnect();
  }
});

test("health reports PostgreSQL, 200", async () => {
  await api.get("/api/health").expect(200, { status: "ok", database: "up" });
});
test("CORS permits the configured origin", async () => {
  await api
    .options("/api/rooms")
    .set("Origin", "https://client.example.test")
    .set("Access-Control-Request-Method", "GET")
    .expect(204)
    .expect("Access-Control-Allow-Origin", "https://client.example.test");
});
test("CORS does not permit other origins", async () => {
  const response = await api
    .get("/api/rooms")
    .set("Origin", "https://unknown.example.test")
    .expect(200);
  expect(response.headers["access-control-allow-origin"]).toBeUndefined();
});
test("login issues JWT with no password hash, 200", async () => {
  const { body } = await api
    .post("/api/auth/login")
    .send({ email: guestEmail, password })
    .expect(200);
  expect(body.accessToken).toBeTruthy();
  expect(body.passwordHash).toBeUndefined();
});
test("duplicate registration fails, 409", async () => {
  await api
    .post("/api/auth/register")
    .send({ name: "Guest", email: guestEmail, password })
    .expect(409);
});
test("registration rejects a client-supplied admin role, 400", async () => {
  await api
    .post("/api/auth/register")
    .send({ name: "Guest", email: guestEmail, password, role: "admin" })
    .expect(400);
});
test("registration rejects malformed JSON, 400", async () => {
  await api
    .post("/api/auth/register")
    .set("Content-Type", "application/json")
    .send("{")
    .expect(400);
});
test("public catalog returns a room with its related category, 200", async () => {
  const { body } = await api
    .get(`/api/rooms?categoryId=${category.id}&guests=2&maxPrice=25000`)
    .expect(200);
  expect(body).toHaveLength(1);
  expect(body[0].category.id).toBe(category.id);
});
test("catalog rejects invalid guest counts, 400", async () => {
  await api.get("/api/rooms?guests=0").expect(400);
});
test("missing room returns 404", async () => {
  await api.get("/api/rooms/2147483647").expect(404);
});
test("profile requires a token, 401", async () => {
  await api.get("/api/profile").expect(401);
});
test("ordinary guest cannot create rooms, 403", async () => {
  await api
    .post("/api/rooms")
    .set("Authorization", guest)
    .send(newRoom("blocked"))
    .expect(403);
});
test("admin can create, get, edit and delete a room", async () => {
  const { body } = await api
    .post("/api/rooms")
    .set("Authorization", admin)
    .send(newRoom(`crud-${tag.slice(0, 6)}`))
    .expect(201);
  const url = `/api/rooms/${body.id}`;
  await api.get(url).expect(200);
  await api.patch(url).set("Authorization", admin).send({ capacity: 4 }).expect(200);
  await api.delete(url).set("Authorization", admin).expect(200, { id: body.id });
  await api.get(url).expect(404);
});
test("only an admin can upload a photo that serves as WebP", async () => {
  const photo = await sharp({
    create: { width: 4, height: 4, channels: 3, background: "blue" },
  })
    .png()
    .toBuffer();
  const url = `/api/rooms/${room.id}/photo`;
  await api
    .put(url)
    .set("Authorization", guest)
    .set("Content-Type", "image/png")
    .send(photo)
    .expect(403);
  const { body } = await api
    .put(url)
    .set("Authorization", admin)
    .set("Content-Type", "image/png")
    .send(photo)
    .expect(200);
  await api
    .get(body.imageUrl)
    .expect("Content-Type", /image\/webp/)
    .expect(200);
});
test("upload rejects an unsupported media type, 415", async () => {
  await api
    .put(`/api/rooms/${room.id}/photo`)
    .set("Authorization", admin)
    .set("Content-Type", "text/plain")
    .send("text")
    .expect(415);
});
test("two parallel reservations cannot take the same room", async () => {
  const body = { roomId: room.id, guests: 2, checkIn: day(10), checkOut: day(12) };
  const reserve = () =>
    api.post("/api/bookings").set("Authorization", guest).send(body);
  const replies = await Promise.all([reserve(), reserve()]);
  expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
  bookingId = replies.find(({ status }) => status === 201).body.id;
});
test("paid reservation exposes PDF, QR, reward, review and preview email only through the proper routes", async () => {
  const path = `/api/bookings/${bookingId}`;
  await api.post(`${path}/pay-demo`).set("Authorization", admin).expect(404);
  await api.post(`${path}/pay-demo`).set("Authorization", guest).expect(200);
  const { body } = await api.get(`${path}/qr`).set("Authorization", guest).expect(200);
  expect(body.image).toMatch(/^data:image\/png;base64,/);
  const voucher = await api
    .get(`${path}/voucher`)
    .set("Authorization", guest)
    .expect(200);
  expect(voucher.body.subarray(0, 4).toString()).toBe("%PDF");
  const rewards = await Promise.all(
    [1, 2].map(() =>
      api.post(`${path}/reward`).set("Authorization", guest).expect(200),
    ),
  );
  expect(rewards[0].body.rewardCode).toBeTruthy();
  expect(rewards[0].body).toEqual(rewards[1].body);
  await api
    .put(`/api/guestbook/${bookingId}`)
    .set("Authorization", guest)
    .send({ text: "A simple booking experience." })
    .expect(200);
  const list = await api.get("/api/guestbook").expect(200);
  expect(list.body).toContainEqual(
    expect.objectContaining({ text: "A simple booking experience.", kind: "booking" }),
  );
  await sendPendingMail();
  const preview = await readFile(`.local/mail/${bookingId}.eml`, "utf8");
  expect(preview).toMatch(/voucher\.pdf/);
  expect(preview).toMatch(/ticket\.png/);
});
