import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

export function Header({ dark, toggleTheme }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(window.scrollY > 46);
  const location = useLocation();
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 46);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  useEffect(() => {
    const close = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const solid = scrolled || open || location.pathname !== "/";
  return (
    <header
      className={
        "header" + (solid ? " header--solid" : "") + (open ? " header--open" : "")
      }
    >
      <div className="container header__inner">
        <Link className="brand" to="/" onClick={() => setOpen(false)}>
          StayHere<span>.</span>
        </Link>
        <nav
          id="site-nav"
          className="header__nav"
          aria-label="Main navigation"
          onClick={() => setOpen(false)}
        >
          <Link to="/#about">The hotel</Link>
          <Link to="/#rooms">Rooms</Link>
          <Link to="/#gallery">Gallery</Link>
          <Link to="/#questions">FAQ</Link>
        </nav>
        <div className="header__actions">
          <button
            className="theme-button"
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            aria-pressed={dark}
            onClick={toggleTheme}
          >
            {dark ? "☀" : "☾"}
          </button>
          <Link className="account-link" to="/account" onClick={() => setOpen(false)}>
            My stay ↗
          </Link>
          <button
            className="menu-toggle"
            aria-controls="site-nav"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
    </header>
  );
}
