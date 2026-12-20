import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  getFlights,
  getSeats,
  getBookings,
  createBooking,
  createRoundTripBooking,
  cancelBooking,
  addRating,
  signup,
  login,
  logout,
  userFromToken,
  getReviews,
  createReview,
} from "./store.js";
import { parsePreferences, recommendFlights } from "./recommendations.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json());

function currentUser(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return userFromToken(token);
}

function tokenFrom(req) {
  const header = req.headers.authorization || "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "skybook-api", time: new Date().toISOString() });
});

app.post("/api/auth/signup", (req, res) => {
  try {
    const result = signup(req.body || {});
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/auth/login", (req, res) => {
  try {
    res.json(login(req.body || {}));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/auth/logout", (req, res) => {
  logout(tokenFrom(req));
  res.json({ ok: true });
});

app.get("/api/auth/me", (req, res) => {
  res.json({ user: currentUser(req) });
});

app.get("/api/flights", (_req, res) => {
  res.json(getFlights());
});

app.get("/api/flights/:id/seats", (req, res) => {
  try {
    res.json(getSeats(req.params.id));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/api/bookings", (req, res) => {
  const user = currentUser(req);
  res.json(getBookings(user?.id));
});

app.post("/api/bookings", (req, res) => {
  try {
    const booking = createBooking(req.body || {}, currentUser(req));
    res.status(201).json(booking);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/bookings/round-trip", (req, res) => {
  try {
    const trip = createRoundTripBooking(req.body || {}, currentUser(req));
    res.status(201).json(trip);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/bookings/:id/cancel", (req, res) => {
  try {
    const booking = cancelBooking(req.params.id, currentUser(req));
    res.json(booking);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/flights/:id/ratings", (req, res) => {
  try {
    const flight = addRating(req.params.id, req.body?.rating);
    res.status(201).json(flight);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/api/flights/:id/reviews", (req, res) => {
  res.json(getReviews(req.params.id));
});

app.post("/api/flights/:id/reviews", (req, res) => {
  try {
    const review = createReview(req.params.id, req.body || {}, currentUser(req));
    res.status(201).json(review);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/recommendations", (req, res) => {
  try {
    const request = req.body || {};
    const prefs = request.text
      ? parsePreferences(request.text)
      : request.preferences || {};
    res.json(recommendFlights(prefs));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

const dist = path.resolve(__dirname, "..", "dist");
app.use(express.static(dist));
app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(dist, "index.html"), (err) => {
    if (err) next();
  });
});

app.listen(PORT, () => {
  console.log(`SkyBook API running at http://localhost:${PORT}`);
});
