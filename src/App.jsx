import { Fragment, useEffect, useMemo, useState } from "react";
import "./App.css";
import { api, clearToken, getToken, setToken } from "./api";
import RecommendationsPanel from "./components/RecommendationsPanel";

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

function departureBucket(time) {
  const hour = Number(String(time).split(":")[0]);
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  return "evening";
}

function matchesFlight(f, q, filters, reverse = false) {
  const fromTerm = reverse ? q.to : q.from;
  const toTerm = reverse ? q.from : q.to;
  const matchFrom = fromTerm
    ? f.from.toLowerCase().includes(fromTerm.toLowerCase()) ||
      f.fromCode.toLowerCase().includes(fromTerm.toLowerCase())
    : true;
  const matchTo = toTerm
    ? f.to.toLowerCase().includes(toTerm.toLowerCase()) ||
      f.toCode.toLowerCase().includes(toTerm.toLowerCase())
    : true;
  const dateTerm = reverse ? q.returnDate : q.date;
  const matchDate = dateTerm ? f.date === dateTerm : true;
  const matchAirline = filters.airline ? f.airline === filters.airline : true;
  const matchPrice = filters.maxPrice ? f.price <= Number(filters.maxPrice) : true;
  const matchTime = filters.time === "any" ? true : departureBucket(f.departure) === filters.time;
  const matchRating = filters.minRating ? f.rating >= Number(filters.minRating) : true;
  const matchStops = filters.stops === "any"
    ? true
    : filters.stops === "nonstop"
      ? f.stops === "Non-stop"
      : f.stops !== "Non-stop";

  return matchFrom && matchTo && matchDate && matchAirline &&
    matchPrice && matchTime && matchRating && matchStops;
}

function sortFlights(list, sortBy) {
  const sorted = [...list];
  if (sortBy === "price-low") return sorted.sort((a, b) => a.price - b.price);
  if (sortBy === "price-high") return sorted.sort((a, b) => b.price - a.price);
  if (sortBy === "rating") return sorted.sort((a, b) => b.rating - a.rating);
  if (sortBy === "seats") return sorted.sort((a, b) => b.seatsAvailable - a.seatsAvailable);
  return sorted.sort((a, b) => b.rating * 20 - b.price / 50 - (a.rating * 20 - a.price / 50));
}

function groupBookings(list) {
  const groups = [];
  for (const booking of list) {
    if (!booking.tripId) {
      groups.push({ key: booking.id, booking });
      continue;
    }
    let group = groups.find((g) => g.tripId === booking.tripId);
    if (!group) {
      group = { key: booking.tripId, tripId: booking.tripId, legs: [], total: 0 };
      groups.push(group);
    }
    group.legs.push(booking);
    group.total += Number(booking.total || 0);
  }
  groups.forEach((group) => {
    if (group.legs) {
      group.legs.sort((a, b) =>
        (a.leg === "outbound" ? 0 : 1) - (b.leg === "outbound" ? 0 : 1)
      );
    }
  });
  return groups;
}

const emptyBooking = {
  email: "",
  passengers: 1,
  passengerDetails: [{ name: "", seat: "" }],
  paymentMethod: "card",
};

function emptyPassengerDetails(count = 1, name = "") {
  return Array.from({ length: count }, () => ({ name, seat: "" }));
}

function FlightCard({
  flight: f,
  user,
  busy,
  selected = false,
  actionLabel = "Book flight",
  reviewOpen,
  reviews,
  reviewForm,
  onBook,
  onToggleReviews,
  onSubmitReview,
  onReviewChange,
}) {
  return (
    <Fragment>
      <article className={`flight-card${selected ? " selected-flight" : ""}`}>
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
            {f.reviewCount > 0 && (
              <span className="review-count">
                {f.reviewCount} review{f.reviewCount === 1 ? "" : "s"}
              </span>
            )}
          </div>
          <div className={`seats ${f.seatsAvailable === 0 ? "soldout" : f.seatsAvailable < 10 ? "low" : ""}`}>
            {f.seatsAvailable === 0
              ? "Sold out"
              : `${f.seatsAvailable} seat${f.seatsAvailable === 1 ? "" : "s"} left`}
          </div>
          <button
            className={`btn ${selected ? "secondary selected-btn" : "primary"}`}
            disabled={f.seatsAvailable === 0}
            onClick={onBook}
          >
            {f.seatsAvailable === 0 ? "Unavailable" : actionLabel}
          </button>

          <button className="reviews-trigger" onClick={onToggleReviews}>
            💬 {reviewOpen === f.id ? "Hide reviews" : `Reviews (${f.reviewCount || 0})`}
          </button>
        </div>
      </article>

      {reviewOpen === f.id && (
        <div className="reviews-panel">
          <h4>Traveler reviews</h4>
          {(reviews[f.id] || []).length === 0 ? (
            <p className="muted small">No reviews yet. Be the first to share your experience.</p>
          ) : (
            <div className="review-list">
              {(reviews[f.id] || []).map((r) => (
                <article className="review-item" key={r.id}>
                  <div className="review-item-top">
                    <strong>{r.author}</strong>
                    <span className="stars compact" aria-label={`Rating ${r.rating} out of 5`}>
                      {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}
                    </span>
                    <time>{new Date(r.createdAt).toLocaleDateString()}</time>
                  </div>
                  <p>{r.text}</p>
                </article>
              ))}
            </div>
          )}
          <form className="review-form" onSubmit={onSubmitReview}>
            <div className="review-form-row">
              <label className="field">
                <span>Your rating</span>
                <select
                  value={reviewForm.rating}
                  onChange={(e) => onReviewChange({ rating: e.target.value })}
                  required
                >
                  <option value="">Stars</option>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} ★</option>
                  ))}
                </select>
              </label>
              {!user && (
                <label className="field">
                  <span>Your name</span>
                  <input
                    value={reviewForm.author}
                    onChange={(e) => onReviewChange({ author: e.target.value })}
                    placeholder="Optional"
                  />
                </label>
              )}
            </div>
            <label className="field">
              <span>{user ? `Posting as ${user.name}` : "Your review"}</span>
              <textarea
                rows="3"
                value={reviewForm.text}
                onChange={(e) => onReviewChange({ text: e.target.value })}
                placeholder="What was your experience like?"
                required
              />
            </label>
            <button className="btn primary small" disabled={busy}>
              {busy ? "Posting…" : "Post review"}
            </button>
          </form>
        </div>
      )}
    </Fragment>
  );
}

export default function App() {
  const [flights, setFlights] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [view, setView] = useState("flights"); // flights | bookings
  const [query, setQuery] = useState({ from: "", to: "", date: "", returnDate: "" });
  const [tripType, setTripType] = useState("one-way");
  const [filters, setFilters] = useState({ airline: "", maxPrice: "", time: "any", minRating: "", stops: "any" });
  const [sortBy, setSortBy] = useState("recommended");
  const [selected, setSelected] = useState(null);
  const [selectedReturn, setSelectedReturn] = useState(null);
  const [roundTrip, setRoundTrip] = useState(false);
  const [bookingForm, setBookingForm] = useState(emptyBooking);
  const [returnDetails, setReturnDetails] = useState(emptyPassengerDetails());
  const [bookingStep, setBookingStep] = useState(1); // 1 details, 2 seats, 3 payment, 4 receipt
  const [seatLeg, setSeatLeg] = useState("outbound"); // outbound | return
  const [availableSeats, setAvailableSeats] = useState([]);
  const [seatsByLeg, setSeatsByLeg] = useState({ outbound: [], return: [] });
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [confirmedTrip, setConfirmedTrip] = useState(null);
  const [notice, setNotice] = useState(null);
  const [user, setUser] = useState(null);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [reviewOpen, setReviewOpen] = useState(null);
  const [reviews, setReviews] = useState({}); // flightId -> reviews
  const [reviewForm, setReviewForm] = useState({ rating: "", text: "", author: "" });
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function loadData() {
    try {
      const [flightData, bookingData] = await Promise.all([
        api.getFlights(),
        api.getBookings(),
      ]);
      setFlights(flightData);
      setBookings(bookingData);
      setApiError(null);
    } catch (err) {
      setApiError(err.message || "Could not connect to the API");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    async function init() {
      if (getToken()) {
        try {
          const me = await api.me();
          if (me.user) setUser(me.user);
          else clearToken();
        } catch {
          clearToken();
        }
      }
      await loadData();
    }
    init();
  }, []);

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

  const airlines = useMemo(() => {
    const s = new Set(flights.map((f) => f.airline));
    return Array.from(s).sort();
  }, [flights]);

  const filtered = useMemo(
    () => sortFlights(flights.filter((f) => matchesFlight(f, query, filters)), sortBy),
    [flights, query, filters, sortBy]
  );

  const returnFlights = useMemo(() => {
    if (tripType !== "round-trip") return [];
    return sortFlights(flights.filter((f) => matchesFlight(f, query, filters, true)), sortBy);
  }, [flights, query, filters, sortBy, tripType]);

  const groupedBookings = useMemo(() => groupBookings(bookings), [bookings]);

  function updateQuery(patch) {
    setQuery((prev) => ({ ...prev, ...patch }));
    setSelected(null);
    setSelectedReturn(null);
  }

  function clearAll() {
    setQuery({ from: "", to: "", date: "", returnDate: "" });
    setFilters({ airline: "", maxPrice: "", time: "any", minRating: "", stops: "any" });
    setSortBy("recommended");
    setSelected(null);
    setSelectedReturn(null);
  }

  function renderFlightList(list, leg) {
    if (list.length === 0) {
      return (
        <div className="empty">
          <h3>No {leg} flights match your search</h3>
          <p>Try different cities, dates, or clear the filters.</p>
        </div>
      );
    }
    return (
      <div className="flight-list">
        {list.map((f) => {
          const isRoundTripSearch = tripType === "round-trip";
          const isSelected = isRoundTripSearch &&
            ((leg === "outbound" && selected?.id === f.id) ||
              (leg === "return" && selectedReturn?.id === f.id));
          const actionLabel = !isRoundTripSearch
            ? "Book flight"
            : isSelected
              ? `${leg === "return" ? "Return" : "Outbound"} selected`
              : leg === "return"
                ? "Select return"
                : "Select outbound";

          return (
            <FlightCard
              key={f.id}
              flight={f}
              user={user}
              busy={busy}
              selected={isSelected}
              actionLabel={actionLabel}
              reviewOpen={reviewOpen}
              reviews={reviews}
              reviewForm={reviewForm}
              onBook={() => (isRoundTripSearch ? selectRoundTripLeg(leg, f) : openBooking(f))}
              onToggleReviews={() => toggleReviews(f.id)}
              onSubmitReview={(e) => submitReview(e, f.id)}
              onReviewChange={(patch) => setReviewForm((prev) => ({ ...prev, ...patch }))}
            />
          );
        })}
      </div>
    );
  }

  function selectRoundTripLeg(leg, flight) {
    if (leg === "return") setSelectedReturn(flight);
    else setSelected(flight);

    if ((leg === "return" && selected) || (leg === "outbound" && selectedReturn)) {
      setNotice({ type: "success", text: "Both legs selected — continue to checkout below." });
    }
  }

  function resetCheckout() {
    setBookingForm({
      ...emptyBooking,
      email: user?.email || "",
      passengerDetails: [{ name: user?.name || "", seat: "" }],
    });
    setReturnDetails(emptyPassengerDetails());
    setBookingStep(1);
    setSeatLeg("outbound");
    setAvailableSeats([]);
    setSeatsByLeg({ outbound: [], return: [] });
    setConfirmedBooking(null);
    setConfirmedTrip(null);
  }

  async function openBooking(flight) {
    resetCheckout();
    setRoundTrip(false);
    setSelected(flight);
    setSelectedReturn(null);
    try {
      const seats = await api.getSeats(flight.id);
      setAvailableSeats(seats);
      setSeatsByLeg({ outbound: seats, return: [] });
    } catch (err) {
      setNotice({ type: "error", text: err.message || "Could not load seats" });
    }
  }

  async function openRoundTripCheckout() {
    if (!selected || !selectedReturn) {
      setNotice({ type: "error", text: "Choose an outbound and a return flight first." });
      return;
    }
    resetCheckout();
    setRoundTrip(true);
    setReturnDetails(emptyPassengerDetails(1, user?.name || ""));
    try {
      const [outboundSeats, returnSeats] = await Promise.all([
        api.getSeats(selected.id),
        api.getSeats(selectedReturn.id),
      ]);
      setAvailableSeats(outboundSeats);
      setSeatsByLeg({ outbound: outboundSeats, return: returnSeats });
    } catch (err) {
      setNotice({ type: "error", text: err.message || "Could not load seats" });
    }
  }

  function closeBooking() {
    resetCheckout();
    setRoundTrip(false);
    setSelected(null);
    setSelectedReturn(null);
  }

  function maxPassengers() {
    if (!selected) return 1;
    if (!roundTrip || !selectedReturn) return selected.seatsAvailable || 1;
    return Math.min(selected.seatsAvailable || 1, selectedReturn.seatsAvailable || 1);
  }

  function checkoutTotal() {
    const perPerson = Number(selected?.price || 0) +
      (roundTrip ? Number(selectedReturn?.price || 0) : 0);
    return perPerson * Number(bookingForm.passengers || 1);
  }

  function currentDetails() {
    return roundTrip && seatLeg === "return" ? returnDetails : bookingForm.passengerDetails;
  }

  function currentSeats() {
    return roundTrip && seatLeg === "return" ? seatsByLeg.return : availableSeats;
  }

  function setCurrentDetails(next) {
    if (roundTrip && seatLeg === "return") setReturnDetails(next);
    else {
      setBookingForm((prev) => ({
        ...prev,
        passengerDetails: typeof next === "function" ? next(prev.passengerDetails) : next,
      }));
    }
  }

  function changePassengerCount(next) {
    const passengers = Math.max(1, Math.min(Number(next) || 1, maxPassengers()));
    const names = bookingForm.passengerDetails.map((p) => p.name);
    setBookingForm((prev) => ({
      ...prev,
      passengers,
      passengerDetails: Array.from({ length: passengers }, (_, i) => ({
        name: prev.passengerDetails[i]?.name || names[i] || "",
        seat: prev.passengerDetails[i]?.seat || "",
      })),
    }));
    setReturnDetails((prev) =>
      Array.from({ length: passengers }, (_, i) => ({
        name: bookingForm.passengerDetails[i]?.name || names[i] || "",
        seat: prev[i]?.seat || "",
      }))
    );
  }

  function updatePassenger(index, patch) {
    setBookingForm((prev) => ({
      ...prev,
      passengerDetails: prev.passengerDetails.map((p, i) => (i === index ? { ...p, ...patch } : p)),
    }));
    if (roundTrip && Object.prototype.hasOwnProperty.call(patch, "name")) {
      setReturnDetails((prev) =>
        prev.map((p, i) => (i === index ? { ...p, name: patch.name } : p))
      );
    }
  }

  function toggleSeat(seat, index) {
    const seats = roundTrip && seatLeg === "return" ? seatsByLeg.return : availableSeats;
    const taken = seats.find((s) => s.seat === seat)?.taken;
    if (taken) return;

    setCurrentDetails((details) => {
      const next = details.map((p) => ({ ...p }));
      const clearing = next[index]?.seat === seat;

      next.forEach((p, i) => {
        if (i !== index && p.seat === seat) p.seat = "";
      });
      if (next[index]) next[index].seat = clearing ? "" : seat;
      return next;
    });
  }

  function goToSeats() {
    if (!bookingForm.passengerDetails.every((p) => p.name.trim())) {
      setNotice({ type: "error", text: "Please enter a name for every passenger." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bookingForm.email.trim())) {
      setNotice({ type: "error", text: "Please enter a valid contact email address." });
      return;
    }
    if (roundTrip && bookingForm.passengers > maxPassengers()) {
      setNotice({ type: "error", text: "Not enough seats are available on both flights." });
      return;
    }
    setBookingStep(2);
  }

  function goToPayment() {
    const missing = [];
    if (bookingForm.passengerDetails.some((p) => !p.seat)) missing.push("outbound");
    if (roundTrip && returnDetails.some((p) => !p.seat)) missing.push("return");
    if (missing.length) {
      setSeatLeg(missing[0]);
      setNotice({
        type: "error",
        text: `Please choose a seat for every passenger on the ${missing[0]} flight.`,
      });
      return;
    }
    setBookingStep(3);
  }

  function continueFromSeats() {
    if (
      roundTrip &&
      seatLeg === "outbound" &&
      bookingForm.passengerDetails.every((p) => p.seat) &&
      returnDetails.some((p) => !p.seat)
    ) {
      setSeatLeg("return");
      return;
    }
    goToPayment();
  }

  async function submitBooking(e) {
    e.preventDefault();
    if (!selected || (roundTrip && !selectedReturn) || busy) return;

    setBusy(true);
    try {
      const passengers = Number(bookingForm.passengers);
      const outboundDetails = bookingForm.passengerDetails.map((p) => ({
        name: p.name.trim(),
        seat: p.seat,
      }));

      if (roundTrip) {
        const trip = await api.createRoundTripBooking({
          outboundFlightId: selected.id,
          returnFlightId: selectedReturn.id,
          passengers,
          email: bookingForm.email.trim(),
          paymentMethod: bookingForm.paymentMethod,
          outboundPassengerDetails: outboundDetails,
          returnPassengerDetails: returnDetails.map((p, i) => ({
            name: outboundDetails[i]?.name || p.name.trim(),
            seat: p.seat,
          })),
        });
        setConfirmedTrip(trip);
        setConfirmedBooking(null);
        setNotice({ type: "success", text: `Round trip confirmed! Reference: ${trip.tripId}` });
      } else {
        const booking = await api.createBooking({
          flightId: selected.id,
          passengers,
          email: bookingForm.email.trim(),
          paymentMethod: bookingForm.paymentMethod,
          passengerDetails: outboundDetails,
        });
        setConfirmedBooking(booking);
        setConfirmedTrip(null);
        setNotice({ type: "success", text: `Booking confirmed! Reference: ${booking.id}` });
      }
      setBookingStep(4);
      await loadData();
    } catch (err) {
      setNotice({ type: "error", text: err.message || "Could not create booking" });
    } finally {
      setBusy(false);
    }
  }

  async function submitAuth(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const payload = authMode === "signup"
        ? { name: authForm.name.trim(), email: authForm.email.trim(), password: authForm.password }
        : { email: authForm.email.trim(), password: authForm.password };
      const result = authMode === "signup"
        ? await api.signup(payload)
        : await api.login(payload);
      setToken(result.token);
      setUser(result.user);
      setShowAuth(false);
      setAuthForm({ name: "", email: "", password: "" });
      setNotice({ type: "success", text: `Welcome, ${result.user.name}!` });
      await loadData();
    } catch (err) {
      setNotice({ type: "error", text: err.message || "Could not sign in" });
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    try {
      await api.logout();
    } catch {
      // Logging out locally is enough even if the server call fails.
    }
    clearToken();
    setUser(null);
    setReviewOpen(null);
    setNotice({ type: "success", text: "You are logged out." });
    await loadData();
  }

  async function toggleReviews(flightId) {
    if (reviewOpen === flightId) {
      setReviewOpen(null);
      return;
    }
    setReviewOpen(flightId);
    setReviewForm({ rating: "", text: "", author: user?.name || "" });
    if (!reviews[flightId]) {
      try {
        const data = await api.getReviews(flightId);
        setReviews((prev) => ({ ...prev, [flightId]: data }));
      } catch (err) {
        setNotice({ type: "error", text: err.message || "Could not load reviews" });
      }
    }
  }

  async function submitReview(e, flightId) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const review = await api.createReview(flightId, {
        rating: Number(reviewForm.rating),
        text: reviewForm.text.trim(),
        author: reviewForm.author.trim(),
      });
      setReviews((prev) => ({
        ...prev,
        [flightId]: [review, ...(prev[flightId] || []).filter((r) => r.id !== review.id)],
      }));
      setReviewForm({ rating: "", text: "", author: user?.name || "" });
      setNotice({ type: "success", text: "Thanks for sharing your review!" });
      await loadData();
    } catch (err) {
      setNotice({ type: "error", text: err.message || "Could not post review" });
    } finally {
      setBusy(false);
    }
  }

  async function cancelBooking(bookingId) {
    setBusy(true);
    try {
      await api.cancelBooking(bookingId);
      setNotice({ type: "success", text: `Booking ${bookingId} cancelled.` });
      await loadData();
    } catch (err) {
      setNotice({ type: "error", text: err.message || "Could not cancel booking" });
    } finally {
      setBusy(false);
    }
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
        <div className="header-actions">
          {user ? (
            <>
              <span className="account-name">Hi, {user.name}</span>
              <button className="btn small secondary" onClick={logout}>Log out</button>
            </>
          ) : (
            <>
              <button
                className="btn small secondary"
                onClick={() => { setAuthMode("login"); setShowAuth(true); }}
              >
                Log in
              </button>
              <button
                className="btn small primary"
                onClick={() => { setAuthMode("signup"); setShowAuth(true); }}
              >
                Sign up
              </button>
            </>
          )}
        </div>
      </header>

      {notice && (
        <div className={`notice notice-${notice.type}`} role="status">
          {notice.text}
        </div>
      )}

      {apiError && (
        <div className="notice notice-error" role="alert">
          API connection error: {apiError}. Run <code>npm run dev</code> so the backend starts on port 4000.
        </div>
      )}

      {loading && (
        <div className="notice notice-loading" role="status">
          Loading flights from the API…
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

              <div className="trip-toggle">
                <button
                  className={tripType === "one-way" ? "active" : ""}
                  onClick={() => {
                    setTripType("one-way");
                    setQuery((q) => ({ ...q, returnDate: "" }));
                    setSelected(null);
                    setSelectedReturn(null);
                  }}
                >
                  One-way
                </button>
                <button
                  className={tripType === "round-trip" ? "active" : ""}
                  onClick={() => {
                    setTripType("round-trip");
                    setSelected(null);
                    setSelectedReturn(null);
                  }}
                >
                  Round-trip
                </button>
              </div>

              <div className="search-bar">
                <label className="field">
                  <span>From</span>
                  <input
                    list="from-options"
                    placeholder="City or code"
                    value={query.from}
                    onChange={(e) => updateQuery({ from: e.target.value })}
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
                    onChange={(e) => updateQuery({ to: e.target.value })}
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
                    onChange={(e) => updateQuery({ date: e.target.value })}
                  />
                </label>
                {tripType === "round-trip" && (
                  <label className="field">
                    <span>Return</span>
                    <input
                      type="date"
                      value={query.returnDate}
                      min={query.date || undefined}
                      onChange={(e) => updateQuery({ returnDate: e.target.value })}
                    />
                  </label>
                )}
                <div className="field">
                  <span>&nbsp;</span>
                  <button className="btn secondary" onClick={clearAll}>Clear</button>
                </div>
              </div>

              <div className="filter-bar">
                <label className="field">
                  <span>Airline</span>
                  <select value={filters.airline} onChange={(e) => setFilters({ ...filters, airline: e.target.value })}>
                    <option value="">All airlines</option>
                    {airlines.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span>Max price</span>
                  <select value={filters.maxPrice} onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}>
                    <option value="">Any price</option>
                    <option value="200">Under $200</option>
                    <option value="400">Under $400</option>
                    <option value="600">Under $600</option>
                    <option value="800">Under $800</option>
                  </select>
                </label>
                <label className="field">
                  <span>Departure</span>
                  <select value={filters.time} onChange={(e) => setFilters({ ...filters, time: e.target.value })}>
                    <option value="any">Any time</option>
                    <option value="morning">Morning (before 12)</option>
                    <option value="afternoon">Afternoon (12–18)</option>
                    <option value="evening">Evening (after 18)</option>
                  </select>
                </label>
                <label className="field">
                  <span>Min rating</span>
                  <select value={filters.minRating} onChange={(e) => setFilters({ ...filters, minRating: e.target.value })}>
                    <option value="">Any rating</option>
                    <option value="4">4.0+</option>
                    <option value="4.5">4.5+</option>
                  </select>
                </label>
                <label className="field">
                  <span>Stops</span>
                  <select value={filters.stops} onChange={(e) => setFilters({ ...filters, stops: e.target.value })}>
                    <option value="any">Any</option>
                    <option value="nonstop">Non-stop</option>
                    <option value="connecting">Connecting</option>
                  </select>
                </label>
              </div>
            </section>

            <RecommendationsPanel onBook={openBooking} />

            <section className="results">
              <div className="results-head">
                <div>
                  <h2>Available flights</h2>
                  <p className="muted">
                    {filtered.length} outbound flight{filtered.length === 1 ? "" : "s"} found
                    {tripType === "round-trip" &&
                      ` · ${returnFlights.length} return flight${returnFlights.length === 1 ? "" : "s"} found`}
                  </p>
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

              {tripType === "round-trip" && (
                <div className="selection-panel">
                  <div className={`selection-slot${selected ? " filled" : ""}`}>
                    <span className="label">Outbound</span>
                    <strong>
                      {selected
                        ? `${selected.fromCode} → ${selected.toCode} · ${selected.date} · ${formatPrice(selected.price)}`
                        : "Choose an outbound flight below"}
                    </strong>
                  </div>
                  <div className={`selection-slot${selectedReturn ? " filled" : ""}`}>
                    <span className="label">Return</span>
                    <strong>
                      {selectedReturn
                        ? `${selectedReturn.fromCode} → ${selectedReturn.toCode} · ${selectedReturn.date} · ${formatPrice(selectedReturn.price)}`
                        : "Choose a return flight below"}
                    </strong>
                  </div>
                  <div className="selection-checkout">
                    <span className="label">Trip estimate</span>
                    <strong>
                      {formatPrice(
                        (Number(selected?.price || 0) + Number(selectedReturn?.price || 0)) *
                          Number(bookingForm.passengers || 1)
                      )}
                    </strong>
                    <button
                      className="btn primary"
                      disabled={!selected || !selectedReturn}
                      onClick={openRoundTripCheckout}
                    >
                      Continue to checkout
                    </button>
                  </div>
                </div>
              )}

              {tripType === "round-trip" ? (
                <>
                  <h3 className="leg-heading">
                    Outbound · {query.from || "Anywhere"} → {query.to || "Anywhere"}
                    {query.date ? ` · ${query.date}` : ""}
                  </h3>
                  {renderFlightList(filtered, "outbound")}

                  <h3 className="leg-heading return">
                    Return · {query.to || "Anywhere"} → {query.from || "Anywhere"}
                    {query.returnDate ? ` · ${query.returnDate}` : ""}
                  </h3>
                  {renderFlightList(returnFlights, "return")}
                </>
              ) : (
                renderFlightList(filtered, "flights")
              )}
            </section>
          </>
        )}

        {view === "bookings" && (
          <section className="bookings">
            <div className="results-head">
              <div>
                <h2>My bookings</h2>
                <p className="muted">
                  {user
                    ? "Your booked flights are saved to your account."
                    : "Guest bookings are stored without an account. Log in to keep new bookings with your account."}
                </p>
              </div>
            </div>

            {bookings.length === 0 ? (
              <div className="empty">
                <h3>No bookings yet</h3>
                <p>Find a flight you like and book it in a few clicks.</p>
                <div className="empty-actions">
                  <button className="btn primary" onClick={() => setView("flights")}>Browse flights</button>
                  {!user && (
                    <button
                      className="btn secondary"
                      onClick={() => { setAuthMode("login"); setShowAuth(true); }}
                    >
                      Log in to see saved bookings
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="booking-list">
                {groupedBookings.map((group) => {
                  if (group.tripId) {
                    return (
                      <article className="booking-card trip-card" key={group.key}>
                        <div className="booking-top">
                          <div>
                            <div className="booking-ref">{group.tripId}</div>
                            <div className="booking-route">
                              Round trip · {group.legs[0]?.fromCode || group.legs[0]?.route?.split(" - ")[0]} ⇄{" "}
                              {group.legs[0]?.toCode || group.legs[0]?.route?.split(" - ")[1]}
                            </div>
                            <div className="flight-meta">
                              {group.legs.length} flights · {group.legs.filter((l) => l.status === "Confirmed").length} confirmed
                            </div>
                          </div>
                          <span className="trip-badge">Round trip</span>
                        </div>
                        <div className="trip-legs">
                          {group.legs.map((leg) => (
                            <div className="trip-leg" key={leg.id}>
                              <div className="trip-leg-head">
                                <div>
                                  <div className="leg-label">
                                    {leg.leg === "outbound" ? "Outbound" : leg.leg === "return" ? "Return" : "Flight"} · {leg.id}
                                  </div>
                                  <div className="booking-route small-route">
                                    {leg.from} ({leg.fromCode || leg.route?.split(" - ")[0]}) → {leg.to} ({leg.toCode || leg.route?.split(" - ")[1]})
                                  </div>
                                  <div className="flight-meta">{leg.airline} · {leg.date} · {leg.departure} - {leg.arrival}</div>
                                </div>
                                <span className={`status ${leg.status.toLowerCase()}`}>{leg.status}</span>
                              </div>
                              <div className="booking-details compact-details">
                                <div><span className="label">Passenger</span><strong>{leg.customerName}</strong></div>
                                <div><span className="label">Seats</span><strong>{leg.seats?.join(", ") || `${leg.passengers} seat(s)`}</strong></div>
                              </div>
                              {leg.status === "Confirmed" && (
                                <div className="booking-actions">
                                  <button className="btn danger" onClick={() => cancelBooking(leg.id)}>
                                    Cancel {leg.leg === "return" ? "return" : "outbound"} leg
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                        <div className="total-row">
                          <span>Trip total</span>
                          <strong>{formatPrice(group.total)}</strong>
                        </div>
                      </article>
                    );
                  }

                  const b = group.booking;
                  return (
                    <article className="booking-card" key={b.id}>
                      <div className="booking-top">
                        <div>
                          <div className="booking-ref">{b.id}</div>
                          <div className="booking-route">{b.from} ({b.fromCode || b.route.split(" - ")[0]}) → {b.to} ({b.toCode || b.route.split(" - ")[1]})</div>
                          <div className="flight-meta">{b.airline} · {b.date} · {b.departure} - {b.arrival}</div>
                        </div>
                        <span className={`status ${b.status.toLowerCase()}`}>{b.status}</span>
                      </div>
                      <div className="booking-details">
                        <div><span className="label">Passenger</span><strong>{b.customerName}</strong></div>
                        <div><span className="label">Email</span><strong>{b.email}</strong></div>
                        <div><span className="label">Seats</span><strong>{b.seats?.join(", ") || `${b.passengers} seat(s)`}</strong></div>
                        <div><span className="label">Total</span><strong>{formatPrice(b.total)}</strong></div>
                        <div><span className="label">Payment</span><strong>{b.payment?.status || "Paid (demo)"}</strong></div>
                      </div>
                      {b.status === "Confirmed" && (
                        <div className="booking-actions">
                          <button className="btn danger" onClick={() => cancelBooking(b.id)}>Cancel booking</button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {showAuth && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Account access">
          <div className="modal">
            <div className="modal-head">
              <div>
                <p className="eyebrow">Your SkyBook account</p>
                <h2>{authMode === "signup" ? "Create an account" : "Welcome back"}</h2>
                <p className="muted">Keep your bookings and reviews together.</p>
              </div>
              <button className="icon-btn" onClick={() => setShowAuth(false)} aria-label="Close">×</button>
            </div>

            <div className="auth-tabs">
              <button
                className={authMode === "login" ? "active" : ""}
                onClick={() => setAuthMode("login")}
              >
                Log in
              </button>
              <button
                className={authMode === "signup" ? "active" : ""}
                onClick={() => setAuthMode("signup")}
              >
                Sign up
              </button>
            </div>

            <form className="booking-form" onSubmit={submitAuth}>
              {authMode === "signup" && (
                <label className="field">
                  <span>Name</span>
                  <input
                    value={authForm.name}
                    onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                    placeholder="Your name"
                    required
                  />
                </label>
              )}
              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  placeholder="you@example.com"
                  required
                />
              </label>
              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  placeholder="At least 6 characters"
                  minLength="6"
                  required
                />
              </label>
              <div className="modal-actions">
                <button type="button" className="btn secondary" onClick={() => setShowAuth(false)}>
                  Cancel
                </button>
                <button className="btn primary" disabled={busy}>
                  {busy ? "Saving…" : authMode === "signup" ? "Create account" : "Log in"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selected && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Book flight">
          <div className="modal modal-wide">
            <div className="modal-head">
              <div>
                <p className="eyebrow">
                  {bookingStep === 4
                    ? roundTrip ? "Round trip confirmed" : "Booking confirmed"
                    : roundTrip ? "Complete your round trip" : "Complete your booking"}
                </p>
                <h2>
                  {roundTrip
                    ? `${selected.from} ⇄ ${selected.to}`
                    : `${selected.from} to ${selected.to}`}
                </h2>
                <p className="muted">
                  {roundTrip && selectedReturn ? (
                    <>
                      <span>Outbound: {selected.airline} · {selected.date} · {selected.departure} - {selected.arrival}</span>
                      <br />
                      <span>Return: {selectedReturn.airline} · {selectedReturn.date} · {selectedReturn.departure} - {selectedReturn.arrival}</span>
                    </>
                  ) : (
                    <span>
                      {selected.airline} · {selected.date} · {selected.departure} - {selected.arrival} · {formatPrice(selected.price)}/person
                    </span>
                  )}
                </p>
              </div>
              <button className="icon-btn" onClick={closeBooking} aria-label="Close">×</button>
            </div>

            {bookingStep < 4 && (
              <div className="stepper" aria-label="Booking progress">
                {["Passengers", "Seats", "Payment"].map((label, i) => {
                  const step = i + 1;
                  return (
                    <div key={label} className={`step ${step === bookingStep ? "current" : step < bookingStep ? "done" : ""}`}>
                      <span className="step-num">{step < bookingStep ? "✓" : step}</span>
                      <span>{label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {bookingStep === 1 && (
              <div className="booking-form">
                <label className="field">
                  <span>Contact email</span>
                  <input
                    type="email"
                    placeholder="you@example.com"
                    value={bookingForm.email}
                    onChange={(e) => setBookingForm({ ...bookingForm, email: e.target.value })}
                    required
                  />
                </label>
                <label className="field">
                  <span>Number of passengers</span>
                  <input
                    type="number"
                    min="1"
                    max={maxPassengers()}
                    value={bookingForm.passengers}
                    onChange={(e) => changePassengerCount(e.target.value)}
                    required
                  />
                </label>
                <div className="passenger-list">
                  {bookingForm.passengerDetails.map((p, i) => (
                    <label className="field" key={i}>
                      <span>Passenger {i + 1} full name</span>
                      <input
                        type="text"
                        placeholder={`Passenger ${i + 1}`}
                        value={p.name}
                        onChange={(e) => updatePassenger(i, { name: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
                <div className="total-row">
                  <span>Estimated total{roundTrip ? " (both flights)" : ""}</span>
                  <strong>{formatPrice(checkoutTotal())}</strong>
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn secondary" onClick={closeBooking}>Cancel</button>
                  <button type="button" className="btn primary" onClick={goToSeats}>Choose seats</button>
                </div>
              </div>
            )}

            {bookingStep === 2 && (
              <div className="booking-form">
                {roundTrip && (
                  <div className="seat-tabs" aria-label="Choose seats for each leg">
                    {["outbound", "return"].map((leg) => {
                      const legFlight = leg === "outbound" ? selected : selectedReturn;
                      const legDetails = leg === "outbound" ? bookingForm.passengerDetails : returnDetails;
                      const legReady = legDetails.every((p) => p.seat);
                      return (
                        <button
                          type="button"
                          key={leg}
                          className={`seat-tab${seatLeg === leg ? " active" : ""}`}
                          onClick={() => setSeatLeg(leg)}
                        >
                          <span className="label">{leg === "outbound" ? "Outbound" : "Return"}</span>
                          <strong>{legFlight ? `${legFlight.fromCode} → ${legFlight.toCode}` : ""}</strong>
                          <small>{legReady ? "✓ Seats selected" : `${legDetails.filter((p) => p.seat).length}/${legDetails.length} seats`}</small>
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="seat-head">
                  <div>
                    <h3>Choose your {roundTrip ? `${seatLeg} seats` : "seats"}</h3>
                    <p className="muted">
                      Select one seat for each passenger
                      {roundTrip ? ` on the ${seatLeg} flight.` : "."}
                    </p>
                  </div>
                  <div className="seat-legend">
                    <span><i className="seat-dot available" /> Available</span>
                    <span><i className="seat-dot selected" /> Selected</span>
                    <span><i className="seat-dot taken" /> Taken</span>
                  </div>
                </div>
                <div className="seat-map">
                  <div className="seat-row seat-labels">
                    <span />
                    {["A", "B", "C", "D"].map((l) => <span key={l}>{l}</span>)}
                  </div>
                  {Array.from({ length: 8 }, (_, rowIndex) => rowIndex + 1).map((row) => (
                    <div className="seat-row" key={row}>
                      <span className="seat-row-num">{row}</span>
                      {["A", "B", "C", "D"].map((letter) => {
                        const seat = `${row}${letter}`;
                        const seatState = currentSeats().find((s) => s.seat === seat);
                        const taken = seatState?.taken || false;
                        const selectedIndex = currentDetails().findIndex((p) => p.seat === seat);
                        return (
                          <button
                            type="button"
                            key={seat}
                            className={`seat ${taken ? "taken" : ""} ${selectedIndex >= 0 ? "selected" : ""}`}
                            disabled={taken}
                            onClick={() => {
                              const target = selectedIndex >= 0
                                ? selectedIndex
                                : Math.max(0, currentDetails().findIndex((p) => !p.seat));
                              toggleSeat(seat, target);
                            }}
                            title={`Seat ${seat}${taken ? " (taken)" : ""}`}
                          >
                            {selectedIndex >= 0 ? `P${selectedIndex + 1}` : taken ? "×" : seat}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
                <div className="passenger-seats">
                  {currentDetails().map((p, i) => (
                    <div key={i}>
                      <span className="label">{p.name || `Passenger ${i + 1}`}</span>
                      <strong>{p.seat || "No seat selected"}</strong>
                    </div>
                  ))}
                </div>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn secondary"
                    onClick={() => {
                      if (roundTrip && seatLeg === "return") setSeatLeg("outbound");
                      else setBookingStep(1);
                    }}
                  >
                    Back
                  </button>
                  <button type="button" className="btn primary" onClick={continueFromSeats}>
                    {roundTrip && seatLeg === "outbound" && returnDetails.some((p) => !p.seat)
                      ? "Choose return seats"
                      : "Continue to payment"}
                  </button>
                </div>
              </div>
            )}

            {bookingStep === 3 && (
              <form className="booking-form" onSubmit={submitBooking}>
                <div className="review-box">
                  <div><span className="label">Passengers</span><strong>{bookingForm.passengers}</strong></div>
                  <div>
                    <span className="label">Outbound</span>
                    <strong>
                      {selected.fromCode} - {selected.toCode} · {bookingForm.passengerDetails.map((p) => p.seat).join(", ")}
                    </strong>
                  </div>
                  {roundTrip && (
                    <div>
                      <span className="label">Return</span>
                      <strong>
                        {selectedReturn.fromCode} - {selectedReturn.toCode} · {returnDetails.map((p) => p.seat).join(", ")}
                      </strong>
                    </div>
                  )}
                  <div><span className="label">Contact</span><strong>{bookingForm.email}</strong></div>
                </div>
                <fieldset className="payment-options">
                  <legend>Payment method (demo)</legend>
                  {[
                    { value: "card", label: "Credit / debit card", icon: "💳" },
                    { value: "paypal", label: "PayPal", icon: "🅿️" },
                    { value: "mobile", label: "Mobile money", icon: "📱" },
                  ].map((option) => (
                    <label key={option.value} className={bookingForm.paymentMethod === option.value ? "payment-option selected" : "payment-option"}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={option.value}
                        checked={bookingForm.paymentMethod === option.value}
                        onChange={(e) => setBookingForm({ ...bookingForm, paymentMethod: e.target.value })}
                      />
                      <span className="payment-icon" aria-hidden="true">{option.icon}</span>
                      <span>{option.label}</span>
                    </label>
                  ))}
                </fieldset>
                <div className="total-row">
                  <span>Total due{roundTrip ? " (both flights)" : ""}</span>
                  <strong>{formatPrice(checkoutTotal())}</strong>
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn secondary" onClick={() => setBookingStep(2)}>Back</button>
                  <button type="submit" className="btn primary" disabled={busy}>
                    {busy ? "Confirming…" : `Pay ${formatPrice(checkoutTotal())}`}
                  </button>
                </div>
              </form>
            )}

            {bookingStep === 4 && confirmedTrip && (
              <div className="confirmation">
                <div className="confirmation-icon" aria-hidden="true">✓</div>
                <h3>Round trip booked!</h3>
                <p className="muted">
                  Seats on both flights are reserved and a confirmation has been sent to {confirmedTrip.email}.
                </p>
                <div className="receipt trip-receipt">
                  <div><span className="label">Trip reference</span><strong>{confirmedTrip.tripId}</strong></div>
                  {[confirmedTrip.outbound, confirmedTrip.return].map((leg) => (
                    <div className="receipt-leg" key={leg.id}>
                      <div>
                        <span className="label">{leg.leg === "outbound" ? "Outbound" : "Return"}</span>
                        <strong>{leg.airline} · {leg.route}</strong>
                      </div>
                      <div><span className="label">Date</span><strong>{leg.date} · {leg.departure} - {leg.arrival}</strong></div>
                      <div><span className="label">Seats</span><strong>{leg.seats.join(", ")}</strong></div>
                      <div>
                        <span className="label">Passengers</span>
                        <strong>{leg.passengerDetails.map((p) => p.name).join(", ")}</strong>
                      </div>
                    </div>
                  ))}
                  <div>
                    <span className="label">Paid</span>
                    <strong>{formatPrice(confirmedTrip.total)} · {confirmedTrip.outbound.payment.method}</strong>
                  </div>
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn secondary" onClick={closeBooking}>Close</button>
                  <button type="button" className="btn primary" onClick={() => { closeBooking(); setView("bookings"); }}>
                    View my bookings
                  </button>
                </div>
              </div>
            )}

            {bookingStep === 4 && confirmedBooking && !confirmedTrip && (
              <div className="confirmation">
                <div className="confirmation-icon" aria-hidden="true">✓</div>
                <h3>You're booked!</h3>
                <p className="muted">Your seat(s) are reserved and a confirmation has been sent to {confirmedBooking.email}.</p>
                <div className="receipt">
                  <div><span className="label">Booking reference</span><strong>{confirmedBooking.id}</strong></div>
                  <div><span className="label">Flight</span><strong>{confirmedBooking.airline} · {confirmedBooking.route}</strong></div>
                  <div><span className="label">Date</span><strong>{confirmedBooking.date}</strong></div>
                  <div><span className="label">Seats</span><strong>{confirmedBooking.seats.join(", ")}</strong></div>
                  <div><span className="label">Passengers</span><strong>{confirmedBooking.passengerDetails.map((p) => p.name).join(", ")}</strong></div>
                  <div><span className="label">Paid</span><strong>{formatPrice(confirmedBooking.total)} · {confirmedBooking.payment.method}</strong></div>
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn secondary" onClick={closeBooking}>Close</button>
                  <button type="button" className="btn primary" onClick={() => { closeBooking(); setView("bookings"); }}>
                    View my bookings
                  </button>
                </div>
              </div>
            )}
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
