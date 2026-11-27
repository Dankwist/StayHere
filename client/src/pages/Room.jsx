import { lazy, Suspense, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { addDays, countNights, hotelToday } from "../../../shared/calendar.js";
import { api, categoryName, money, useResource } from "../lib/hotel";
import { RoomImage } from "../components/Rooms";
import { Notice } from "../components/Notice";

const RoomScene = lazy(() => import("../scene/RoomScene"));

function BookingForm({ room, signedIn }) {
  const navigate = useNavigate();
  const [today] = useState(hotelToday);
  const [query] = useSearchParams();
  const requestedArrival = query.get("arrival");
  const requestedDeparture = query.get("departure");
  const isDate = (value) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value || "") && Number.isFinite(Date.parse(value));
  const [arrival, setArrival] = useState(() =>
    isDate(requestedArrival) && requestedArrival >= today ? requestedArrival : today,
  );
  const [departure, setDeparture] = useState(() => {
    const requestedNights = countNights(arrival, requestedDeparture);
    return isDate(requestedDeparture) && requestedNights >= 1 && requestedNights <= 90
      ? requestedDeparture
      : addDays(arrival, 1);
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nights = countNights(arrival, departure);
  const valid = arrival >= today && nights >= 1 && nights <= 90;

  function changeArrival(event) {
    const next = event.target.value;
    setArrival(next);
    if (next && (departure <= next || countNights(next, departure) > 90)) {
      setDeparture(addDays(next, 1));
    }
  }

  async function reserve(event) {
    event.preventDefault();
    if (!valid || busy) return;
    const guests = Number(new FormData(event.currentTarget).get("guests"));
    if (!signedIn) {
      navigate(
        "/account?" +
          new URLSearchParams({ room: room.id, arrival, departure, guests }),
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const booking = await api("/bookings", {
        method: "POST",
        body: {
          roomId: room.id,
          guests,
          checkIn: arrival,
          checkOut: departure,
        },
      });
      navigate("/account?reserved=" + booking.id);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  const initialGuests = Math.min(
    room.capacity,
    Math.max(1, Number(query.get("guests")) || 1),
  );
  return (
    <aside className="panel booking-panel">
      <div className="booking-panel__heading">
        <h2>Book this room</h2>
        <p>
          <strong>{money(room.nightlyKzt)}</strong> / night
        </p>
      </div>
      <form onSubmit={reserve}>
        <div className="date-fields">
          <label>
            Check-in
            <input
              type="date"
              required
              min={today}
              value={arrival}
              onChange={changeArrival}
            />
          </label>
          <label>
            Check-out
            <input
              type="date"
              required
              min={arrival ? addDays(arrival, 1) : today}
              max={arrival ? addDays(arrival, 90) : undefined}
              value={departure}
              onChange={(event) => setDeparture(event.target.value)}
            />
          </label>
        </div>
        <label>
          Guests
          <select name="guests" aria-label="Guests" defaultValue={initialGuests}>
            {Array.from({ length: room.capacity }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        <div className="booking-panel__total">
          <span>
            {valid
              ? nights + (nights === 1 ? " night" : " nights")
              : "Choose valid dates"}
          </span>
          <b>{valid ? money(nights * room.nightlyKzt) : "—"}</b>
        </div>
        <button className="pill" disabled={busy || !valid}>
          {busy
            ? "Reserving…"
            : signedIn
              ? "Reserve & continue ↗"
              : "Sign in to reserve ↗"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </aside>
  );
}

export default function Room({ tour = false, signedIn }) {
  const { id } = useParams();
  const { data: room, error } = useResource("/rooms/" + id);
  if (!room)
    return (
      <main className="container page">
        <Notice error={Boolean(error)}>
          <p>{error || "Loading room…"}</p>
          <Link to="/#rooms">← All rooms</Link>
        </Notice>
      </main>
    );

  return (
    <main className="container page room-page" key={id + String(tour)}>
      <Link className="back" to={tour ? "/rooms/" + id : "/#rooms"}>
        ← {tour ? "Back to room" : "All rooms"}
      </Link>
      <div className="section-head room-page__heading">
        <h1>
          {categoryName(room.category.name)} <em>{tour ? "walkthrough." : "room."}</em>
        </h1>
        <span>
          Room {room.number} · Up to {room.capacity} guests
        </span>
      </div>
      {tour ? (
        <>
          <Suspense fallback={<Notice>Preparing the room tour…</Notice>}>
            <RoomScene room={room} />
          </Suspense>
          <Link className="pill" to={"/rooms/" + id}>
            Choose dates ↗
          </Link>
        </>
      ) : (
        <div className="booking-grid">
          <div className="room-visual">
            <div className="room-cover">
              <RoomImage room={room} />
            </div>
            <Link className="tour-link" to={"/rooms/" + id + "/tour"}>
              <span>
                <b>Explore in 3D</b>
                <small>Step inside and see the layout</small>
              </span>
              <i aria-hidden="true">↗</i>
            </Link>
          </div>
          <BookingForm room={room} signedIn={signedIn} />
        </div>
      )}
    </main>
  );
}
