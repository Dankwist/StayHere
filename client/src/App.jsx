import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Link,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { PageBoundary } from "./components/PageBoundary";
import { Header } from "./components/Header";
import Home from "./pages/Home";
import Account from "./pages/Account";
import Room from "./pages/Room";
import { useResource } from "./lib/hotel";
import "./App.scss";
import "./styles/_experience.scss";
import "./styles/_rewards.scss";

function Hotel() {
  const [token, setToken] = useState(() => sessionStorage.getItem("stayhere.token"));
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem("stayhere.theme");
    return saved
      ? saved === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
  });
  const [revision, setRevision] = useState(0);
  const rooms = useResource("/rooms", revision);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("stayhere.theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    const update = () => {
      const current = sessionStorage.getItem("stayhere.token");
      setToken(current);
      if (!current && location.pathname !== "/account") {
        navigate("/account", { replace: true });
      }
    };
    window.addEventListener("stayhere-session", update);
    return () => window.removeEventListener("stayhere-session", update);
  }, [location.pathname, navigate]);
  useEffect(() => {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.key, location.hash]);
  function session(value) {
    if (value) sessionStorage.setItem("stayhere.token", value);
    else sessionStorage.removeItem("stayhere.token");
    setToken(value);
  }
  return (
    <>
      <Header dark={dark} toggleTheme={() => setDark(!dark)} />
      <PageBoundary key={location.pathname}>
        <Routes>
          <Route path="/" element={<Home rooms={rooms} />} />
          <Route path="/rooms/:id" element={<Room signedIn={Boolean(token)} />} />
          <Route
            path="/rooms/:id/tour"
            element={<Room tour signedIn={Boolean(token)} />}
          />
          <Route
            path="/account"
            element={
              <Account
                key={token || "guest"}
                token={token}
                onSession={session}
                rooms={rooms}
                refreshRooms={() => setRevision((v) => v + 1)}
              />
            }
          />
          <Route
            path="*"
            element={
              <main className="container page">
                <h1>Page not found.</h1>
                <Link to="/">Return to the lake</Link>
              </main>
            }
          />
        </Routes>
      </PageBoundary>
      <footer className="footer">
        <div className="container">
          <div className="footer__top">
            <h2>
              See you <em>lakeside.</em>
            </h2>
            <Link className="pill" to="/#rooms">
              Find your room ↗
            </Link>
          </div>
          <Link className="footer__word" to="/">
            StayHere.
          </Link>
          <div className="footer__bottom">
            <span>Lakeside hotel</span>
            <Link to="/account">My reservations ↗</Link>
          </div>
        </div>
      </footer>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Hotel />
    </BrowserRouter>
  );
}
