ALTER TABLE "Booking"
  ADD COLUMN "epayInvoiceId" TEXT,
  ADD COLUMN "epayInvoiceSuffix" TEXT;

CREATE UNIQUE INDEX "Booking_epayInvoiceId_key" ON "Booking"("epayInvoiceId");
CREATE UNIQUE INDEX "Booking_epayInvoiceSuffix_key" ON "Booking"("epayInvoiceSuffix");
