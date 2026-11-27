import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Rooms } from "../components/Rooms";
import { Gallery } from "../components/Gallery";
import { categoryName, useResource } from "../lib/hotel";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const story =
  "Take your coffee out to the terrace. Watch the light move across the lake, then come back to a room made for slow mornings.";
const questions = [
  [
    "How do I book a room?",
    "Choose a room, sign in, then select your arrival, departure and number of guests. We will confirm the total before payment.",
  ],
  [
    "Can I explore the room first?",
    "Open any room and choose Explore in 3D. Open the door, move between the bedroom and bathroom, then see the entire layout from above.",
  ],
  [
    "Where is my booking confirmation?",
    "Open My stay after payment. Your reservation and downloadable PDF voucher will appear there.",
  ],
  [
    "Can I check out and another guest arrive on the same day?",
    "Yes. The departure date is the first day the room can be reserved for a new stay.",
  ],
];

function Guestbook() {
  const [revision, setRevision] = useState(0);
  const { data, error } = useResource("/guestbook", revision);
  const [index, setIndex] = useState(0);
  const entry = data?.length ? data[index % data.length] : null;
  return (
    <section className="section guestbook" id="guestbook">
      <div className="container editorial">
        <h2>
          Guest <em>book.</em>
        </h2>
        <div className="quote">
          <span aria-hidden="true">“</span>
          {entry ? (
            <>
              <blockquote>{entry.text}</blockquote>
              <p>
                {entry.author} · {categoryName(entry.category)} ·{" "}
                {entry.kind === "booking" ? "Booking review" : "Stay review"}
              </p>
              {data.length > 1 && (
                <button
                  onClick={() => setIndex((current) => (current + 1) % data.length)}
                >
                  Next review →
                </button>
              )}
            </>
          ) : (
            <>
              <h3>
                {error
                  ? "Reviews are unavailable."
                  : data
                    ? "The first page is yours."
                    : "Loading guest notes…"}
              </h3>
              {error && (
                <button onClick={() => setRevision((current) => current + 1)}>
                  Try again
                </button>
              )}
              {error && <p>{error}</p>}
              {data && (
                <p>
                  Once your reservation is confirmed, you can share feedback from My
                  stay.
                </p>
              )}
            </>
          )}
          <Link className="review-link" to="/account?review=1">
            Write a review ↗
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function Home({ rooms }) {
  const home = useRef(null);
  const [hover, setHover] = useState(null);
  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".hero__photo", {
          scale: 1.18,
          duration: 1.9,
          ease: "power2.out",
        });
        gsap.from(".hero__name, .hero__title, .hero__action", {
          y: 24,
          opacity: 0,
          stagger: 0.13,
          duration: 0.9,
        });
        gsap.fromTo(
          ".story__word",
          { opacity: 0.72 },
          {
            opacity: 1,
            stagger: 0.15,
            ease: "none",
            scrollTrigger: {
              trigger: ".story__text",
              start: "top 88%",
              end: "bottom 45%",
              scrub: true,
            },
          },
        );
        gsap.utils
          .toArray(".section-head, .story__photo, .quote, .faq img")
          .forEach((element) => {
            gsap.from(element, {
              y: 18,
              duration: 0.7,
              scrollTrigger: { trigger: element, start: "top 92%", once: true },
            });
          });
      });
      return () => media.revert();
    },
    { scope: home },
  );

  return (
    <main ref={home} id="main">
      <section className="hero">
        <div className="hero__photo" />
        <div className="container hero__inner">
          <span className="hero__name" aria-hidden="true">
            StayHere.
          </span>
          <div className="hero__bottom">
            <h1 className="hero__title">
              Wake up by
              <br />
              <em>the water.</em>
            </h1>
            <Link className="pill hero__action" to="/#rooms">
              Explore rooms <span>↗</span>
            </Link>
          </div>
        </div>
      </section>
      <section id="about" className="section story">
        <div className="container story__layout">
          <figure className="story__photo">
            <img
              src="/lodge/forest-lodge.jpg"
              loading="lazy"
              alt="Wooden lodge tucked into a green forest by the lake"
            />
          </figure>
          <div className="story__body">
            <h2>
              On the <em>water’s edge.</em>
            </h2>
            <p className="story__text" onPointerLeave={() => setHover(null)}>
              {story.split(" ").map((word, index) => (
                <span
                  key={index}
                  className={
                    "story__word" +
                    (hover !== null && index <= hover ? " illuminated" : "")
                  }
                  onPointerEnter={() => setHover(index)}
                >
                  {word}{" "}
                </span>
              ))}
            </p>
            <Link to="/#gallery" className="story__link">
              See the property ↗
            </Link>
          </div>
        </div>
      </section>
      <Rooms rooms={rooms} />
      <Gallery />
      <Guestbook />
      <section className="section" id="questions">
        <div className="container faq">
          <div>
            <h2>
              Before you <em>arrive.</em>
            </h2>
            {questions.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
          <img
            src="/lodge/autumn-cabin.jpg"
            loading="lazy"
            alt="Cabin reflected in the lake among autumn trees"
          />
        </div>
      </section>
    </main>
  );
}
