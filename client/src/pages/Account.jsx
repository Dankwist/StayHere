import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, categoryName, money, useResource } from "../lib/hotel";
import { openEpay } from "../lib/epay";
import { rewards } from "../../../shared/rewards.js";
import { ReviewComposer } from "../components/ReviewComposer";
import { RewardWheel } from "../components/RewardWheel";
import { Notice } from "../components/Notice";
import Admin from "./Admin";

function SignIn({ onSession }) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [query] = useSearchParams();
  const navigate = useNavigate();
  async function submit(event) {
    event.preventDefault();
    const { name, email, password } = Object.fromEntries(
      new FormData(event.currentTarget),
    );
    setBusy(true);
    setError("");
    try {
      const { accessToken } = await api(register ? "/auth/register" : "/auth/login", {
        method: "POST",
        body: register ? { name, email, password } : { email, password },
      });
      if (!accessToken)
        throw new Error(
          "This server did not return a session. Open the site using the current StayHere server.",
        );
      onSession(accessToken);

      const room = query.get("room");
      if (room && /^\d+$/.test(room)) {
        const dates = new URLSearchParams(query);
        dates.delete("room");
        navigate("/rooms/" + room + "?" + dates, { replace: true });
      } else {
        navigate(
          { pathname: "/account", search: query.toString() },
          {
            replace: true,
          },
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-layout">
      <div className="login-photo">
        <span>StayHere</span>
        <p>Come back to the lake.</p>
      </div>
      <div className="panel">
        <h1>{register ? "Create an account" : "Welcome back."}</h1>
        <form onSubmit={submit}>
          {register && (
            <label>
              Name
              <input name="name" autoComplete="name" maxLength="80" required />
            </label>
          )}
          <label>
            Email
            <input type="email" name="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete={register ? "new-password" : "current-password"}
              minLength="8"
              required
            />
          </label>
          <button className="pill" disabled={busy}>
            {register ? "Create account" : "Sign in"}
          </button>
        </form>
        <button
          className="text-button"
          onClick={() => {
            setRegister(!register);
            setError("");
          }}
        >
          {register ? "Already a guest? Sign in" : "New guest? Create an account"}
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}

function BookingVoucher({ bookingId, busy, onDownload }) {
  const [revision, setRevision] = useState(0);
  const qr = useResource("/bookings/" + bookingId + "/qr", revision);
  const loading = qr.revision !== revision;
  return (
    <div className="reservation__voucher">
      <div className="reservation__qr" aria-busy={loading}>
        {qr.data ? (
          <img
            src={qr.data.image}
            width="152"
            height="152"
            alt="Booking verification QR code"
          />
        ) : loading ? (
          <p role="status">Loading QR code…</p>
        ) : (
          <>
            <p>QR code unavailable</p>
            <button
              className="text-button"
              onClick={() => setRevision((value) => value + 1)}
            >
              Try again
            </button>
          </>
        )}
      </div>
      <button disabled={busy} onClick={onDownload}>
        Download PDF ↓
      </button>
    </div>
  );
}

function VoucherEmail({ stay, recipient, live, busy, onSend }) {
  const { emailSentAt, emailPreviewAt, mailFailedAt, mailNextTry } = stay;
  const message = emailSentAt
    ? `Accepted by the mail server for ${recipient}.`
    : !live
      ? "Email preview mode. No message has been sent to your inbox."
      : mailFailedAt
        ? "The email could not be sent. We’ll retry automatically."
        : mailNextTry
          ? `Sending your confirmation to ${recipient}…`
          : emailPreviewAt
            ? "A preview was saved. You can now send the voucher to your inbox."
            : `Send the PDF voucher and QR code to ${recipient}.`;

  return (
    <div className="reservation__email">
      <p role="status">
        <strong>Confirmation email</strong> {message}
      </p>
      {live && !emailSentAt && !mailNextTry && (
        <button disabled={busy} onClick={onSend}>
          Send voucher
        </button>
      )}
    </div>
  );
}

function Reservation({
  stay,
  payment,
  recipient,
  liveMail,
  refresh,
  onReward,
  onCheckPayment,
}) {
  const reward = rewards.find(({ code }) => code === stay.rewardCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function action(task) {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function pay() {
    const { payment } = await api(`/bookings/${stay.id}/checkout`, { method: "POST" });
    await openEpay(payment);
  }
  async function sendVoucher() {
    await api("/bookings/" + stay.id + "/send-voucher", { method: "POST" });
    refresh();
  }
  async function download() {
    const blob = await api("/bookings/" + stay.id + "/voucher", { blob: true });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "StayHere-" + stay.roomNumber + ".pdf";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <article className="reservation" id={"reservation-" + stay.id}>
      <div>
        <small>{stay.status === "paid" ? "Confirmed" : "Awaiting payment"}</small>
        <h3>
          {categoryName(stay.categoryName)} · {stay.roomNumber}
        </h3>
        <dl className="reservation__details">
          <div>
            <dt>Check-in</dt>
            <dd>{stay.checkIn.slice(0, 10)}</dd>
          </div>
          <div>
            <dt>Check-out</dt>
            <dd>{stay.checkOut.slice(0, 10)}</dd>
          </div>
          <div>
            <dt>Guests</dt>
            <dd>{stay.guests}</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{money(stay.totalKzt)}</dd>
          </div>
        </dl>
        {stay.status === "paid" && (
          <>
            <p className="reservation__reference">Booking reference: {stay.id}</p>
            <button className="reservation__reward" onClick={() => onReward(stay.id)}>
              <span aria-hidden="true">{reward?.symbol || "✦"}</span>
              {reward ? reward.label : "Spin for a stay gift"}
            </button>
          </>
        )}
      </div>
      {stay.status === "paid" ? (
        <BookingVoucher
          bookingId={stay.id}
          busy={busy}
          onDownload={() => action(download)}
        />
      ) : (
        <div className="reservation__checkout">
          <p>
            Held until{" "}
            {new Date(stay.expiresAt).toLocaleTimeString("en", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
          <button
            className="pill"
            disabled={busy || payment?.mode !== "epay"}
            onClick={() => action(pay)}
          >
            {busy
              ? "Opening Halyk ePay…"
              : payment?.mode === "epay"
                ? "Pay with Halyk ePay ↗"
                : "Card checkout unavailable"}
          </button>
          {payment?.sandbox && <p>Test payment · No money will be charged.</p>}
          {stay.paymentStarted && payment?.mode === "epay" && (
            <button onClick={() => onCheckPayment(stay.id)}>
              Check payment status
            </button>
          )}
        </div>
      )}
      {stay.status === "paid" && (
        <VoucherEmail
          stay={stay}
          recipient={recipient}
          live={liveMail}
          busy={busy}
          onSend={() => action(sendVoucher)}
        />
      )}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}

export default function Account({ token, onSession, rooms, refreshRooms }) {
  const [revision, setRevision] = useState(0);
  const [rewardChoice, setRewardChoice] = useState(undefined);
  const [query, setQuery] = useSearchParams();
  const [checkAttempt, setCheckAttempt] = useState(0);
  const [bankStatus, setBankStatus] = useState(null);

  const profile = useResource(token ? "/profile" : null, revision);
  const payment = useResource(token ? "/payment-options" : null);
  const refresh = () => setRevision((value) => value + 1);
  const data = profile.data;
  const profileLoaded = Boolean(data);
  const returningId = query.get("checkout") === "return" ? query.get("booking") : null;
  const confirmed = data?.bookings.find(({ id }) => id === returningId);
  const activeReward =
    rewardChoice === undefined && confirmed && !confirmed.rewardCode
      ? confirmed
      : data?.bookings.find(({ id }) => id === rewardChoice);
  const statusMessage = bankStatus?.id === returningId ? bankStatus.message : "";

  function checkPayment(id) {
    const next = new URLSearchParams(query);
    next.set("checkout", "return");
    next.set("booking", id);
    next.set("reserved", id);
    setBankStatus(null);
    setCheckAttempt((value) => value + 1);
    setQuery(next, { replace: true });
  }

  useEffect(() => {
    if (!token || !returningId || !profileLoaded || confirmed) return;
    const controller = new AbortController();
    const deadline = Date.now() + 35000;
    let timer;

    async function verify() {
      try {
        const { status } = await api(`/bookings/${returningId}/verify-payment`, {
          method: "POST",
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (status === "paid") {
          setRevision((value) => value + 1);
          return;
        }
        const message = {
          authorized:
            "Halyk ePay authorized the payment. The reservation will be confirmed after the bank completes the charge.",
          failed:
            "The bank did not complete the payment. Check your card details before trying again.",
          expired: "This hold has expired. The reservation was not confirmed.",
          unpaid: "This reservation is no longer awaiting payment.",
        }[status];
        if (message || Date.now() >= deadline) {
          setBankStatus({
            id: returningId,
            message:
              message ||
              (status === "not_found"
                ? "Halyk ePay could not find this payment. If you received a receipt, check its order number before trying to pay again."
                : "The bank is still processing the payment. Check again in a moment."),
          });
          return;
        }
        timer = setTimeout(verify, 3500);
      } catch (problem) {
        if (!controller.signal.aborted) {
          setBankStatus({ id: returningId, message: problem.message });
        }
      }
    }

    verify();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [token, returningId, profileLoaded, confirmed, checkAttempt]);

  useEffect(() => {
    if (!token || !data) return;
    const mailQueued = data.bookings.some((stay) => stay.mailNextTry);
    if (!mailQueued && !data.pending?.length) return;
    const timer = setTimeout(refresh, mailQueued ? 3000 : 12000);
    return () => clearTimeout(timer);
  }, [token, data, profile.error, revision]);
  useEffect(() => {
    if (!profileLoaded) return;
    const destination = query.get("reserved")
      ? "reservation-" + query.get("reserved")
      : query.has("review")
        ? "reviews"
        : null;
    if (destination)
      document.getElementById(destination)?.scrollIntoView({ block: "start" });
  }, [profileLoaded, query]);
  return (
    <main className="container page" id="main">
      {!token ? (
        <SignIn onSession={onSession} />
      ) : !data ? (
        <Notice error={Boolean(profile.error)}>
          <p>{profile.error || "Opening your account…"}</p>
          {profile.error && <button onClick={refresh}>Try again</button>}
          <button onClick={() => onSession(null)}>Sign out</button>
        </Notice>
      ) : (
        <>
          <div className="account-hero">
            <div>
              <p>{data.user.role === "admin" ? "Staff account" : "My stay"}</p>
              <h1>
                Hello, <em>{data.user.name}.</em>
              </h1>
              <p>{data.user.email}</p>
            </div>
            <button onClick={() => onSession(null)}>Sign out</button>
          </div>
          <div className="account-section">
            <div className="section-head">
              <h2>Your reservations</h2>
              <Link to="/#rooms">Browse rooms ↗</Link>
            </div>
            {returningId && (
              <Notice>
                {confirmed
                  ? `Room ${confirmed.roomNumber} is confirmed. Your voucher is ready below.`
                  : statusMessage || "Checking your payment with Halyk ePay…"}
                {!confirmed && statusMessage && (
                  <button onClick={() => checkPayment(returningId)}>Check again</button>
                )}
              </Notice>
            )}
            {query.get("checkout") === "cancelled" && (
              <Notice>
                Checkout was closed. You can return to it while your reservation is
                held.
              </Notice>
            )}
            {payment.error && (
              <Notice error>Payment information is temporarily unavailable.</Notice>
            )}
            {profile.error && (
              <Notice error>
                <p>{profile.error}</p>
                <button onClick={refresh}>Retry</button>
              </Notice>
            )}
            {[
              { title: "Booking basket", stays: data.pending },
              { title: "Confirmed stays", stays: data.bookings },
            ].map(({ title, stays }) =>
              stays?.length ? (
                <section className="account-bookings" key={title} aria-label={title}>
                  <h3>{title}</h3>
                  {stays.map((stay) => (
                    <Reservation
                      key={stay.id}
                      stay={stay}
                      payment={payment.data}
                      recipient={data.user.email}
                      liveMail={data.liveMail}
                      refresh={refresh}
                      onReward={setRewardChoice}
                      onCheckPayment={checkPayment}
                    />
                  ))}
                </section>
              ) : null,
            )}
            {!data.pending?.length && !data.bookings.length && (
              <div className="empty">
                <p>Your next lakeside stay starts here.</p>
                <Link className="pill" to="/#rooms">
                  Find a room ↗
                </Link>
              </div>
            )}
          </div>
          <ReviewComposer bookings={data.bookings} onSaved={refresh} />
          {activeReward && (
            <RewardWheel
              key={activeReward.id}
              stay={activeReward}
              onClose={() => setRewardChoice(null)}
              onSaved={() => {
                setRewardChoice(activeReward.id);
                refresh();
              }}
            />
          )}
          {data.user.role === "admin" && (
            <Admin rooms={rooms} refreshRooms={refreshRooms} />
          )}
        </>
      )}
    </main>
  );
}
