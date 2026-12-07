import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { db } from "../config/db.js";
import { HttpError } from "../errors/http.js";

const sandbox = {
  terminal: "67e34d63-102f-4bd1-898e-370781d0074d",
  clientId: "test",
  clientSecret: "yF587AV9Ms94qN2QShFzVR3vFnWkhjbAK3sG",
  oauth: "https://test-epay-oauth.epayment.kz/oauth2/token",
  api: "https://test-epay-api.epayment.kz",
};
const scope =
  "webapi usermanagement email_send verification statement statistics payment";
const currency = "KZT";

export function epayReady() {
  return process.env.PAYMENT_MODE === "epay";
}

function credentials() {
  if (!epayReady()) throw new HttpError(503, "Halyk ePay is unavailable.");
  return {
    terminal: process.env.EPAY_TERMINAL_ID || sandbox.terminal,
    clientId: process.env.EPAY_CLIENT_ID || sandbox.clientId,
    clientSecret: process.env.EPAY_CLIENT_SECRET || sandbox.clientSecret,
  };
}

async function bankJson(url, options) {
  try {
    const reply = await fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
    const result = await reply.json();
    if (reply.ok || (reply.status === 404 && String(result.resultCode) === "102")) {
      return result;
    }
    console.error("Halyk ePay HTTP status:", reply.status);
  } catch (error) {
    console.error("Halyk ePay request:", error.cause?.code || error.name);
  }
  throw new HttpError(503, "Halyk ePay did not respond. Please try again.");
}

async function fetchToken(fields = {}) {
  const { terminal, clientId, clientSecret } = credentials();
  const data = new FormData();
  for (const [key, value] of Object.entries({
    grant_type: "client_credentials",
    scope,
    client_id: clientId,
    client_secret: clientSecret,
    terminal,
    ...fields,
  }))
    data.set(key, String(value));

  const auth = await bankJson(sandbox.oauth, { method: "POST", body: data });
  if (typeof auth.access_token !== "string" || !auth.access_token) {
    throw new HttpError(422, "Halyk ePay could not authenticate the test terminal.");
  }
  return auth;
}

let statusToken;
let statusRequest;
async function getStatusToken() {
  if (statusToken?.expiresAt > Date.now()) return statusToken.value;
  statusRequest ||= fetchToken()
    .then((auth) => {
      statusToken = {
        value: auth.access_token,
        expiresAt: Date.now() + Math.max(0, Number(auth.expires_in) - 30) * 1000,
      };
      return statusToken.value;
    })
    .finally(() => {
      statusRequest = null;
    });
  return statusRequest;
}

function callbackSecret(invoiceId) {
  return createHmac("sha256", process.env.JWT_SECRET)
    .update("epay-callback:" + invoiceId)
    .digest("hex");
}

function appOrigin() {
  return process.env.CLIENT_URL || `http://127.0.0.1:${process.env.PORT || 3000}`;
}

function returnToBooking(bookingId, result) {
  const url = new URL("/account", appOrigin());
  url.searchParams.set("checkout", result);
  url.searchParams.set("booking", bookingId);
  url.searchParams.set("reserved", bookingId);
  return url.href;
}

async function assignInvoice(booking) {
  if (booking.epayInvoiceId) return booking.epayInvoiceId;
  for (let attempt = 0; attempt < 5; attempt++) {
    const suffix = String(randomInt(0, 1000000)).padStart(6, "0");
    const prefix = String(randomInt(100000000, 1000000000));
    try {
      const result = await db.booking.updateMany({
        where: { id: booking.id, epayInvoiceId: null, status: "pending" },
        data: { epayInvoiceId: prefix + suffix, epayInvoiceSuffix: suffix },
      });
      if (result.count) return prefix + suffix;
      const saved = await db.booking.findUniqueOrThrow({ where: { id: booking.id } });
      if (saved.epayInvoiceId) return saved.epayInvoiceId;
      break;
    } catch (error) {
      if (error.code !== "P2002") throw error;
    }
  }
  throw new HttpError(409, "Could not allocate a payment reference. Try again.");
}

export async function beginEpay(req, res) {
  const { terminal } = credentials();
  const booking = await db.booking.findFirstOrThrow({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (
    booking.status !== "pending" ||
    booking.expiresAt.getTime() < Date.now() + 21 * 60000
  ) {
    throw new HttpError(
      409,
      "This hold is too close to expiry to open a new bank form. If you already paid, check the payment status.",
    );
  }

  const invoiceId = await assignInvoice(booking);
  const callback = new URL(
    "/api/payments/epay/callback",
    process.env.EPAY_CALLBACK_ORIGIN || appOrigin(),
  ).href;
  const payment = {
    invoiceId,
    terminal,
    amount: booking.totalKzt,
    currency,
    description: "StayHere accommodation",
    language: "eng",
    autoBackLink: true,
    backLink: returnToBooking(booking.id, "return"),
    failureBackLink: returnToBooking(booking.id, "cancelled"),
    postLink: callback,
    failurePostLink: callback,
  };
  const auth = await fetchToken({
    invoiceID: invoiceId,
    amount: payment.amount,
    currency,
    postLink: callback,
    failurePostLink: callback,
    secret_hash: callbackSecret(invoiceId),
  });
  if (
    !Number.isFinite(Number(auth.expires_in)) ||
    Number(auth.expires_in) * 1000 + 30000 >= booking.expiresAt.getTime() - Date.now()
  ) {
    throw new HttpError(
      409,
      "The bank form would outlast this reservation. Please make a new reservation when the hold expires.",
    );
  }
  res.set("Cache-Control", "no-store").json({ payment: { ...payment, auth } });
}

const captureRequests = new Map();

async function captureSandboxPayment(transactionId) {
  let request = captureRequests.get(transactionId);
  if (!request) {
    request = (async () => {
      const auth = await fetchToken({ scope: "transfer" });
      const response = await fetch(
        `${sandbox.api}/operation/${encodeURIComponent(transactionId)}/charge`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${auth.access_token}` },
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!response.ok) {
        console.error("Halyk ePay sandbox capture HTTP status:", response.status);
      }
    })().finally(() => captureRequests.delete(transactionId));
    captureRequests.set(transactionId, request);
  }
  try {
    await request;
  } catch (error) {
    console.error(
      "Halyk ePay sandbox capture request:",
      error.cause?.code || error.name,
    );
  }
}

async function syncPayment(booking) {
  if (booking.status === "paid") return "paid";
  if (!booking.epayInvoiceId) return "unpaid";
  if (booking.status !== "pending" || booking.expiresAt.getTime() <= Date.now()) {
    return "expired";
  }

  const { terminal } = credentials();
  const result = await bankJson(
    `${sandbox.api}/check-status/payment/transaction/${booking.epayInvoiceId}`,
    { headers: { Authorization: `Bearer ${await getStatusToken()}` } },
  );
  const bankCode = String(result.resultCode);
  if (bankCode === "101") return "failed";
  if (bankCode === "102") return "not_found";
  if (bankCode === "107") return "waiting";
  if (bankCode !== "100")
    throw new HttpError(503, "The bank could not verify this payment.");

  const transaction = result.transaction;
  if (
    String(transaction?.invoiceID) !== booking.epayInvoiceId ||
    transaction?.terminalID !== terminal ||
    transaction?.currency !== currency ||
    Number(transaction?.amount) !== booking.totalKzt
  ) {
    throw new HttpError(409, "The bank transaction does not match your reservation.");
  }
  if (
    ["FAILED", "REJECT", "REFUND", "CANCEL", "CANCEL_OLD", "3D"].includes(
      transaction.statusName,
    )
  )
    return "failed";
  if (transaction.statusName === "AUTH") {
    if (String(transaction.reasonCode) !== "0" || terminal !== sandbox.terminal) {
      return "authorized";
    }
    if (typeof transaction.id !== "string" || !transaction.id) {
      throw new HttpError(503, "The bank response has no transaction reference.");
    }
    await captureSandboxPayment(transaction.id);
    return "waiting";
  }
  if (transaction.statusName !== "CHARGE") return "waiting";
  if (typeof transaction.id !== "string" || !transaction.id) {
    throw new HttpError(503, "The bank response has no transaction reference.");
  }

  const now = new Date();
  const paid = await db.booking.updateMany({
    where: { id: booking.id, status: "pending", expiresAt: { gt: now } },
    data: {
      status: "paid",
      paymentRef: "epay-test:" + transaction.id,
      ticket: randomBytes(24).toString("hex"),
      paidAt: now,
      mailNextTry: now,
    },
  });
  if (paid.count) return "paid";
  const saved = await db.booking.findUniqueOrThrow({ where: { id: booking.id } });
  return saved.paymentRef === "epay-test:" + transaction.id ? "paid" : "expired";
}

export async function verifyEpay(req, res) {
  const booking = await db.booking.findFirstOrThrow({
    where: { id: req.params.id, userId: req.user.id },
  });
  res.set("Cache-Control", "no-store").json({ status: await syncPayment(booking) });
}

export async function epayCallback(req, res) {
  const { invoiceId, secret_hash: secret } = req.body || {};
  if (
    !epayReady() ||
    typeof invoiceId !== "string" ||
    !/^\d{6,15}$/.test(invoiceId) ||
    typeof secret !== "string" ||
    !/^[0-9a-f]{64}$/.test(secret) ||
    !timingSafeEqual(Buffer.from(secret), Buffer.from(callbackSecret(invoiceId)))
  ) {
    throw new HttpError(400, "Invalid Halyk ePay notification.");
  }
  const booking = await db.booking.findUniqueOrThrow({
    where: { epayInvoiceId: invoiceId },
  });
  await syncPayment(booking);
  res.sendStatus(200);
}
