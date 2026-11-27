import { useState } from "react";
import { Link } from "react-router-dom";
import { categoryName, money, roomPhoto, useResource } from "../lib/hotel";

export function RoomImage({ room, ...props }) {
  const custom = room.imageUrl || "/rooms/" + encodeURIComponent(room.number) + ".jpg";
  return (
    <img
      {...props}
      src={custom}
      alt={categoryName(room.category.name) + " room interior"}
      onError={(event) => {
        const img = event.currentTarget;
        if (img.getAttribute("src") === custom) img.src = roomPhoto(room);
        else if (img.getAttribute("src") !== "/rooms/standard.jpg")
          img.src = "/rooms/standard.jpg";
      }}
    />
  );
}

const empty = { categoryId: "", guests: "", maxPrice: "" };

export function Rooms({ rooms }) {
  const [filters, setFilters] = useState(empty);
  const categories = useResource("/categories");
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value),
  );
  const results = useResource(query.size ? `/rooms?${query}` : null);
  const catalog = query.size ? results : rooms;
  const update = (event) =>
    setFilters({ ...filters, [event.target.name]: event.target.value });
  return (
    <section className="section rooms" id="rooms">
      <div className="container">
        <div className="section-head">
          <h2>
            Find your <em>stay.</em>
          </h2>
          <span>Rooms & suites</span>
        </div>
        <form className="catalog-filters" onSubmit={(event) => event.preventDefault()}>
          <label>
            Category
            <select name="categoryId" value={filters.categoryId} onChange={update}>
              <option value="">All categories</option>
              {categories.data?.map(({ id, name }) => (
                <option value={id} key={id}>
                  {categoryName(name)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Guests
            <select name="guests" value={filters.guests} onChange={update}>
              <option value="">Any capacity</option>
              {[
                1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
              ].map((number) => (
                <option key={number}>{number}</option>
              ))}
            </select>
          </label>
          <label>
            Max nightly rate
            <select name="maxPrice" value={filters.maxPrice} onChange={update}>
              <option value="">Any budget</option>
              {[20000, 35000, 50000, 100000].map((amount) => (
                <option value={amount} key={amount}>
                  {money(amount)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setFilters(empty)}
            disabled={!query.size}
          >
            Clear filters
          </button>
        </form>
        {catalog.error && <p role="alert">{catalog.error}</p>}
        {!catalog.data && !catalog.error && <p>Loading rooms…</p>}
        {catalog.data?.length === 0 && <p>No rooms match these filters.</p>}
        <div className="room-grid">
          {catalog.data?.map((room) => (
            <Link key={room.id} className="room-card" to={"/rooms/" + room.id}>
              <div className="room-card__image">
                <RoomImage room={room} loading="lazy" />
                <span>View room ↗</span>
              </div>
              <div className="room-card__line">
                <h3>{categoryName(room.category.name)}</h3>
                <b>{money(room.nightlyKzt)}</b>
              </div>
              <div className="room-card__line">
                <small>
                  Room {room.number} · Sleeps {room.capacity}
                </small>
                <small>per night</small>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
