import { useState } from "react";
import { api, categoryName, money, useResource } from "../lib/hotel";

export default function Admin({ rooms, refreshRooms }) {
  const categories = useResource("/categories");
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const photo = formData.get("photo");
    formData.delete("photo");
    const data = Object.fromEntries(formData);
    if (
      photo?.size &&
      (photo.size > 3 * 1024 * 1024 ||
        !["image/jpeg", "image/png", "image/webp"].includes(photo.type))
    ) {
      setNotice("Choose a JPEG, PNG or WebP file up to 3 MB.");
      return;
    }
    for (const key of ["categoryId", "capacity", "nightlyKzt"])
      data[key] = Number(data[key]);
    setBusy(true);
    try {
      const room = await api(selected ? "/rooms/" + selected.id : "/rooms", {
        method: selected ? "PATCH" : "POST",
        body: data,
      });
      if (photo?.size) {
        try {
          await api(`/rooms/${room.id}/photo`, {
            method: "PUT",
            body: photo,
            upload: true,
          });
        } catch (problem) {
          setSelected(room);
          setNotice("Room details saved. Photo upload failed: " + problem.message);
          refreshRooms();
          return;
        }
      }
      form.reset();
      setSelected(null);
      setNotice("Room saved.");
      refreshRooms();
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(room) {
    if (!window.confirm("Delete room " + room.number + "?")) return;
    setBusy(true);
    try {
      await api("/rooms/" + room.id, { method: "DELETE" });
      setSelected(null);
      setNotice("Room removed.");
      refreshRooms();
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel admin">
      <h2>Manage rooms</h2>
      {(rooms.error || categories.error) && (
        <p role="alert">{rooms.error || categories.error}</p>
      )}
      {rooms.data?.map((room) => (
        <div className="inventory" key={room.id}>
          <span>
            {room.number} · {categoryName(room.category.name)} ·{" "}
            {money(room.nightlyKzt)}
          </span>
          <button disabled={busy} onClick={() => setSelected(room)}>
            Edit
          </button>
          <button disabled={busy} onClick={() => remove(room)}>
            Delete
          </button>
        </div>
      ))}
      <h3>{selected ? "Edit room " + selected.number : "Add a room"}</h3>
      <form key={selected?.id || "new"} onSubmit={save}>
        <label>
          Room number
          <input
            name="number"
            maxLength="12"
            defaultValue={selected?.number}
            required
          />
        </label>
        <label>
          Category
          <select name="categoryId" defaultValue={selected?.categoryId} required>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {categoryName(c.name)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Capacity
          <input
            type="number"
            min="1"
            max="20"
            name="capacity"
            defaultValue={selected?.capacity || 2}
            required
          />
        </label>
        <label>
          Nightly rate (KZT)
          <input
            type="number"
            min="1"
            max="1000000"
            name="nightlyKzt"
            defaultValue={selected?.nightlyKzt}
            required
          />
        </label>
        <label>
          Room photo (JPEG, PNG or WebP; max 3 MB)
          <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
        </label>
        <button className="pill" disabled={busy || !categories.data?.length}>
          Save room
        </button>
        {selected && (
          <button type="button" onClick={() => setSelected(null)}>
            Cancel edit
          </button>
        )}
      </form>
      <p role="status">{notice}</p>
    </section>
  );
}
