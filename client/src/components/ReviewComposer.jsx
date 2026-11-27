import { useState } from "react";
import { hotelToday } from "../../../shared/calendar.js";
import { api, categoryName } from "../lib/hotel";
import { Link } from "react-router-dom";

function ReviewForm({ stay, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [published, setPublished] = useState(false);
  const pastStay = stay.checkOut.slice(0, 10) <= hotelToday();

  async function submit(event) {
    event.preventDefault();
    const text = new FormData(event.currentTarget).get("text").trim();
    if (text.length < 8) {
      setError("Write at least 8 characters.");
      return;
    }
    setError("");
    setPublished(false);
    setBusy(true);
    try {
      await api(`/guestbook/${stay.id}`, { method: "PUT", body: { text } });
      setPublished(true);
      onSaved();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="review-form" onSubmit={submit}>
      <label>
        {pastStay ? "What was your stay like?" : "How was the booking process?"}
        <textarea
          name="text"
          minLength="8"
          maxLength="500"
          required
          defaultValue={stay.reviewText || ""}
        />
      </label>
      <button className="pill" disabled={busy}>
        {busy ? "Saving…" : stay.reviewText ? "Update review" : "Publish review"}
      </button>
      {published && <p role="status">Your review is now in the Guestbook.</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export function ReviewComposer({ bookings, onSaved }) {
  const [selected, setSelected] = useState("");
  const stay = bookings.find(({ id }) => id === selected) || bookings[0];
  return (
    <section className="panel account-reviews" id="reviews">
      <h2>
        Leave a <em>review.</em>
      </h2>
      {stay ? (
        <>
          <label className="account-reviews__booking">
            Choose a confirmed reservation
            <select
              value={stay.id}
              onChange={(event) => setSelected(event.target.value)}
            >
              {bookings.map((item) => (
                <option key={item.id} value={item.id}>
                  {categoryName(item.categoryName)} · {item.roomNumber} ·{" "}
                  {item.checkIn.slice(0, 10)}
                </option>
              ))}
            </select>
          </label>
          <ReviewForm key={stay.id} stay={stay} onSaved={onSaved} />
        </>
      ) : (
        <p>Your review form opens as soon as a reservation is confirmed.</p>
      )}
      <Link to="/#guestbook">Read the Guestbook ↗</Link>
    </section>
  );
}
