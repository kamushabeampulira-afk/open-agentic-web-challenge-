import { useEffect, useMemo, useState } from "react";
import "./App.css";
import { initialFlights } from "./data/flights";

const STORAGE_KEY = "skybook_state_v1";

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function Stars({ value }) {
  const full = Math.floor(value);
  const half = value - full >= 0.5;
  return (
    <span className="stars" aria-label={`Rating ${value.toFixed(1)} out of 5`}>
      {"★".repeat(full)}
      {half ? "½" : ""}
      {"☆".repeat(5 - full - (half ? 1 : 0))}
      <span className="stars-num">{value.toFixed(1)}</span>
    </span>
  );
}

function formatPrice(n) {
  return `$${n.toLocaleString()}`;
}

const emptyBooking = { name: "", email: "", passengers: 1 };

export default function App() {
  const saved = loadState();
  const [flights, setFlights] = useState(saved?.flights || initialFlights);
  const [bookings, setBookings] = useState(saved?.bookings || []);
  const [view, setView] = useState("flights"); // flights | bookings
  const [query, setQuery] = useState({ from: "", to: "", date: "" });
  const [sortBy, setSortBy] = useState("recommended");
  const [selected, setSelected] = useState(null);
  const [bookingForm, setBookingForm] = useState(emptyBooking);
  const [notice, setNotice] = useState(null);
  const [ratingPick, setRatingPick] = useState({}); // flightId -> pending rating

  useEffect(() => {
    saveState({ flights, bookings });
  }, [flights, bookings]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  const locations = useMemo(() => {
    const s = new Set();
    flights.forEach((f) => {
      s.add(f.from);
      s.add(f.to);
    });
    return Array.from(s).sort();
  }, [flights]);

  const filtered = useMemo(() => {
    let list = flights.filter((f) => {
      const matchFrom = query.from
        ? f.from.toLowerCase().includes(query.from.toLowerCase()) ||
          f.fromCode.toLowerCase().includes(query.from.toLowerCase())
        : true;
      const matchTo = query.to
        ? f.to.toLowerCase().includes(query.to.toLowerCase()) ||
          f.toCode.toLowerCase().includes(query.to.toLowerCase())
        : true;
      const matchDate = query.date ? f.date === query.date : true;
      return matchFrom && matchTo && matchDate;
    });

    if (sortBy === "price-low") list = [...list].sort((a, b) => a.price - b.price);
    else if (sortBy === "price-high") list = [...list].sort((a, b) => b.price - a.price);
    else if (sortBy === "rating") list = [...list].sort((a, b) => b.rating - a.rating);
    else if (sortBy === "seats") list = [...list].sort((a, b) => b.seatsAvailable - a.seatsAvailable);
    else list = [...list].sort((a, b) => b.rating * 20 - b.price / 50 - (a.rating * 20 - a.price / 50));

    return list;
  }, [flights, query, sortBy]);

  function openBooking(flight) {
    setSelected(flight);
    setBookingForm(emptyBooking);
  }

  function closeBooking() {
    setSelected(null);
    setBookingForm(emptyBooking);
  }

  function submitBooking(e) {
    e.preventDefault();
    if (!selected) return;
    const passengers = Number(bookingForm.passengers);
    if (!bookingForm.name.trim() || !bookingForm.email.trim()) {
      setNotice({ type: "error", text: "Please fill in your name and email." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bookingForm.email)) {
      setNotice({ type: "error", text: "Please enter a valid email address." });
      return;
    }
    if (passengers < 1 || passengers > selected.seatsAvailable) {
      setNotice({ type: "error", text: `You can book between 1 and ${selected.seatsAvailable} seat(s).` });
      return;
    }

    const booking = {
      id: "BK-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
      flightId: selected.id,
      airline: selected.airline,
      route: `${selected.fromCode} → ${selected.toCode}`,
      from: selected.from,
      to: selected.to,
      date: selected.date,
      departure: selected.departure,
      arrival: selected.arrival,
      passengers,
      total: selected.price * passengers,
      customerName: bookingForm.name.trim(),
      email: bookingForm.email.trim(),
      status: "Confirmed",
      bookedAt: new Date().toISOString(),
    };

    setBookings((prev) => [booking, ...prev]);
    setFlights((prev) =>
      prev.map((f) =>
        f.id === selected.id ? { ...f, seatsAvailable: f.seatsAvailable - passengers } : f
      )
    );
    setNotice({ type: "success", text: `Booking confirmed! Reference: ${booking.id}` });
    closeBooking();
    setView("bookings");
  }

  function submitRating(flightId) {
    const value = Number(ratingPick[flightId]);
    if (!value || value < 1 || value > 5) {
      setNotice({ type: "error", text: "Pick a rating from 1 to 5." });
      return;
    }
    setFlights((prev) =>
      prev.map((f) => {
        if (f.id !== flightId) return f;
        const newCount = f.ratingCount + 1;
        const newRating = (f.rating * f.ratingCount + value) / newCount;
        return { ...f, rating: Math.round(newRating * 10) / 10, ratingCount: newCount };
      })
    );
    setRatingPick((p) => ({ ...p, [flightId]: "" }));
    setNotice({ type: "success", text: "Thanks for rating this flight!" });
  }

  function cancelBooking(bookingId) {
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) return;
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: "Cancelled" } : b))
    );
    setFlights((prev) =>
      prev.map((f) =>
        f.id === booking.flightId
          ? { ...f, seatsAvailable: f.seatsAvailable + booking.passengers }
          : f
      )
    );
    setNotice({ type: "success", text: `Booking ${bookingId} cancelled.` });
  }

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">✈</div>
          <div>
            <div className="brand-name">SkyBook</div>
            <div className="brand-tag">Find it. Rate it. Book it.</div>
          </div>
        </div>
        <nav className="nav">
          <button
            className={view === "flights" ? "nav-btn active" : "nav-btn"}
            onClick={() => setView("flights")}
          >
            Flights
          </button>
          <button
            className={view === "bookings" ? "nav-btn active" : "nav-btn"}
            onClick={() => setView("bookings")}
          >
            My Bookings
            {bookings.length > 0 && <span className="badge">{bookings.length}</span>}
          </button>
        </nav>
      </header>

      {notice && (
        <div className={`notice notice-${notice.type}`} role="status">
          {notice.text}
        </div>
      )}

      <main className="main">
        {view === "flights" && (
          <>
            <section className="hero-panel">
              <p className="eyebrow">Your next trip starts here</p>
              <h1>Book flights with confidence.</h1>
              <p className="hero-sub">
                Compare available flights, check real traveler ratings, and book the one that fits you.
              </p>

              <div className="search-bar">
                <label className="field">
                  <span>From</span>
                  <input
                    list="from-options"
                    placeholder="City or code"
                    value={query.from}
                    onChange={(e) => setQuery({ ...query, from: e.target.value })}
                  />
                  <datalist id="from-options">
                    {locations.map((l) => <option key={l} value={l} />)}
                  </datalist>
                </label>
                <label className="field">
                  <span>To</span>
                  <input
                    list="to-options"
                    placeholder="City or code"
                    value={query.to}
                    onChange={(e) => setQuery({ ...query, to: e.target.value })}
                  />
                  <datalist id="to-options">
                    {locations.map((l) => <option key={l} value={l} />)}
                  </datalist>
                </label>
                <label className="field">
                  <span>Date</span>
                  <input
                    type="date"
                    value={query.date}
                    onChange={(e) => setQuery({ ...query, date: e.target.value })}
                  />
                </label>
                <div className="field">
                  <span>&nbsp;</span>
                  <button
                    className="btn secondary"
                    onClick={() => setQuery({ from: "", to: "", date: "" })}
                  >
                    Clear
                  </button>
                </div>
              </div>
            </section>

            <section className="results">
              <div className="results-head">
                <div>
                  <h2>Available flights</h2>
                  <p className="muted">{filtered.length} flight{filtered.length === 1 ? "" : "s"} found</p>
                </div>
                <label className="sort">
                  <span>Sort by</span>
                  <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                    <option value="recommended">Recommended</option>
                    <option value="price-low">Price: low to high</option>
                    <option value="price-high">Price: high to low</option>
                    <option value="rating">Top rated</option>
                    <option value="seats">Most seats</option>
                  </select>
                </label>
              </div>

              {filtered.length === 0 ? (
                <div className="empty">
                  <h3>No flights match your search</h3>
                  <p>Try different cities or clear the date filter.</p>
                </div>
              ) : (
                <div className="flight-list">
                  {filtered.map((f) => (
                    <article className="flight-card" key={f.id}>
                      <div className="flight-left">
                        <div className="airline-logo" aria-hidden="true">{f.logo}</div>
                        <div>
                          <div className="airline-name">{f.airline}</div>
                          <div className="flight-meta">{f.id} · {f.aircraft} · {f.stops}</div>
                        </div>
                      </div>

                      <div className="flight-route">
                        <div className="route-time">
                          <span className="time">{f.departure}</span>
                          <span className="code">{f.fromCode}</span>
                          <span className="city">{f.from}</span>
                        </div>
                        <div className="route-mid">
                          <span className="duration">{f.duration}</span>
                          <div className="route-line"><span className="plane">✈</span></div>
                          <span className="date">{f.date}</span>
                        </div>
                        <div className="route-time right">
                          <span className="time">{f.arrival}</span>
                          <span className="code">{f.toCode}</span>
                          <span className="city">{f.to}</span>
                        </div>
                      </div>

                      <div className="flight-right">
                        <div className="price">{formatPrice(f.price)}</div>
                        <div className="per">per person</div>
                        <div className="rating-row">
                          <Stars value={f.rating} />
                          <span className="rating-count">({f.ratingCount})</span>
                        </div>
                        <div className={`seats ${f.seatsAvailable === 0 ? "soldout" : f.seatsAvailable < 10 ? "low" : ""}`}>
                          {f.seatsAvailable === 0
                            ? "Sold out"
                            : `${f.seatsAvailable} seat${f.seatsAvailable === 1 ? "" : "s"} left`}
                        </div>
                        <button
                          className="btn primary"
                          disabled={f.seatsAvailable === 0}
                          onClick={() => openBooking(f)}
                        >
                          {f.seatsAvailable === 0 ? "Unavailable" : "Book flight"}
                        </button>

                        <div className="rate-box">
                          <label>
                            <span>Rate this flight</span>
                            <div className="rate-controls">
                              <select
                                value={ratingPick[f.id] || ""}
                                onChange={(e) => setRatingPick((p) => ({ ...p, [f.id]: e.target.value }))}
                              >
                                <option value="">Score</option>
                                {[5, 4, 3, 2, 1].map((n) => (
                                  <option key={n} value={n}>{n} ★</option>
                                ))}
                              </select>
                              <button className="btn small" onClick={() => submitRating(f.id)}>Rate</button>
                            </div>
                          </label>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {view === "bookings" && (
          <section className="bookings">
            <div className="results-head">
              <div>
                <h2>My bookings</h2>
                <p className="muted">Your booked flights are saved on this device.</p>
              </div>
            </div>

            {bookings.length === 0 ? (
              <div className="empty">
                <h3>No bookings yet</h3>
                <p>Find a flight you like and book it in a few clicks.</p>
                <button className="btn primary" onClick={() => setView("flights")}>Browse flights</button>
              </div>
            ) : (
              <div className="booking-list">
                {bookings.map((b) => (
                  <article className="booking-card" key={b.id}>
                    <div className="booking-top">
                      <div>
                        <div className="booking-ref">{b.id}</div>
                        <div className="booking-route">{b.from} ({b.route.split(" → ")[0]}) → {b.to} ({b.route.split(" → ")[1]})</div>
                        <div className="flight-meta">{b.airline} · {b.date} · {b.departure} - {b.arrival}</div>
                      </div>
                      <span className={`status ${b.status.toLowerCase()}`}>{b.status}</span>
                    </div>
                    <div className="booking-details">
                      <div><span className="label">Passenger</span><strong>{b.customerName}</strong></div>
                      <div><span className="label">Email</span><strong>{b.email}</strong></div>
                      <div><span className="label">Seats</span><strong>{b.passengers}</strong></div>
                      <div><span className="label">Total</span><strong>{formatPrice(b.total)}</strong></div>
                    </div>
                    {b.status === "Confirmed" && (
                      <div className="booking-actions">
                        <button className="btn danger" onClick={() => cancelBooking(b.id)}>Cancel booking</button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {selected && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Book flight">
          <div className="modal">
            <div className="modal-head">
              <div>
                <p className="eyebrow">Complete your booking</p>
                <h2>{selected.from} to {selected.to}</h2>
                <p className="muted">
                  {selected.airline} · {selected.date} · {selected.departure} - {selected.arrival} · {formatPrice(selected.price)}/person
                </p>
              </div>
              <button className="icon-btn" onClick={closeBooking} aria-label="Close">×</button>
            </div>

            <form className="booking-form" onSubmit={submitBooking}>
              <label className="field">
                <span>Full name</span>
                <input
                  type="text"
                  placeholder="Your name"
                  value={bookingForm.name}
                  onChange={(e) => setBookingForm({ ...bookingForm, name: e.target.value })}
                  required
                />
              </label>
              <label className="field">
                <span>Email address</span>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={bookingForm.email}
                  onChange={(e) => setBookingForm({ ...bookingForm, email: e.target.value })}
                  required
                />
              </label>
              <label className="field">
                <span>Passengers</span>
                <input
                  type="number"
                  min="1"
                  max={selected.seatsAvailable}
                  value={bookingForm.passengers}
                  onChange={(e) => setBookingForm({ ...bookingForm, passengers: e.target.value })}
                  required
                />
              </label>

              <div className="total-row">
                <span>Total</span>
                <strong>{formatPrice(selected.price * Math.max(1, Number(bookingForm.passengers) || 1))}</strong>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn secondary" onClick={closeBooking}>Cancel</button>
                <button type="submit" className="btn primary">Confirm booking</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <footer className="footer">
        <span>SkyBook</span>
        <span className="muted">Hackathon starter · Built with React + Vite</span>
      </footer>
    </div>
  );
}
