import { countNights, addDays, hotelToday } from "../shared/calendar.js";
import { normalizePhoto, roomPhotoUrl } from "../src/services/room-photo.js";
import sharp from "sharp";

const png = () =>
  sharp({ create: { width: 8, height: 8, channels: 3, background: "green" } })
    .png()
    .toBuffer();

test("counts one night between consecutive dates", () =>
  expect(countNights("2027-01-01", "2027-01-02")).toBe(1));
test("counts multiple nights across a leap day", () =>
  expect(countNights("2028-02-28", "2028-03-01")).toBe(2));
test("same-day arrival and departure are zero nights", () =>
  expect(countNights("2027-01-01", "2027-01-01")).toBe(0));
test("departure before arrival is negative", () =>
  expect(countNights("2027-01-02", "2027-01-01")).toBe(-1));
test("adding a day rolls over the year", () =>
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01"));
test("hotel dates use the Kazakhstan time zone", () =>
  expect(hotelToday(new Date("2026-11-27T20:00:00Z"))).toBe("2026-11-28"));
test("missing uploaded photos use the client fallback", () =>
  expect(roomPhotoUrl(1)).toBeNull());
test("stored photos have a versioned URL", () =>
  expect(roomPhotoUrl(5, "version-1")).toBe("/api/rooms/5/photo?v=version-1"));
test("image service converts a PNG into WebP", async () => {
  const output = await normalizePhoto(await png(), "image/png");
  expect((await sharp(output).metadata()).format).toBe("webp");
});
test("image service rejects unsupported media", async () => {
  await expect(
    normalizePhoto(Buffer.from("<svg/>"), "image/svg+xml"),
  ).rejects.toMatchObject({ status: 415 });
});
test("image service checks the actual format", async () => {
  await expect(normalizePhoto(await png(), "image/jpeg")).rejects.toMatchObject({
    status: 400,
  });
});
test("image service rejects empty content", async () => {
  await expect(normalizePhoto(Buffer.alloc(0), "image/png")).rejects.toMatchObject({
    status: 400,
  });
});
test("image service rejects files above 3 MB", async () => {
  await expect(
    normalizePhoto(Buffer.alloc(3 * 1024 * 1024 + 1), "image/png"),
  ).rejects.toMatchObject({ status: 413 });
});
