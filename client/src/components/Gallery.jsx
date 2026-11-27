import { useState } from "react";

const photos = [
  ["/lodge/lakeside-cabin.jpg", "A wooden cabin beneath the mountains"],
  ["/rooms/suite.jpg", "Inside the suite"],
  ["/lodge/forest-lodge.jpg", "The forest lodge"],
  ["/lodge/autumn-cabin.jpg", "Autumn at the water’s edge"],
  ["/lodge/mountain-lake.jpg", "The mountain lake"],
  ["/rooms/family.jpg", "A room for slower mornings"],
];

export function Gallery() {
  const [index, setIndex] = useState(0);
  const move = (step) => setIndex((i) => (i + step + photos.length) % photos.length);
  return (
    <section className="gallery section" id="gallery">
      <div className="container">
        <div className="section-head">
          <h2>
            Through the <em>lens.</em>
          </h2>
          <div className="controls">
            <button aria-label="Previous photo" onClick={() => move(-1)}>
              ←
            </button>
            <button aria-label="Next photo" onClick={() => move(1)}>
              →
            </button>
          </div>
        </div>
        <figure>
          <div className="gallery-pair">
            <img
              key={index}
              src={photos[index][0]}
              alt={photos[index][1]}
              loading="lazy"
            />
            <button onClick={() => move(1)} aria-label="Show next photograph">
              <img src={photos[(index + 1) % photos.length][0]} alt="" loading="lazy" />
            </button>
          </div>
          <figcaption aria-live="polite">
            {photos[index][1]}{" "}
            <small>
              {index + 1} / {photos.length}
            </small>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
