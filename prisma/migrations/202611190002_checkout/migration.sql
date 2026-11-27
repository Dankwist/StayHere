ALTER TABLE "Booking" ADD COLUMN "paymentRef" TEXT;
CREATE UNIQUE INDEX "Booking_paymentRef_key" ON "Booking"("paymentRef");
ALTER TABLE "Booking" ADD COLUMN "expiresAt" TIMESTAMP(3);
UPDATE "Booking" SET "expiresAt" = "createdAt" + interval '15 minutes';
ALTER TABLE "Booking" ALTER COLUMN "expiresAt" SET NOT NULL;
