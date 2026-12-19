import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  getFlights,
  getSeats,
  getBookings,
  createBooking,
  cancelBooking,
  addRating,
} from "./store.js";
import { parsePreferences, recommendFlights } from "./recommendations.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "skybook-api", time: new Date().toISOString() });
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

app.get("/api/bookings", (_req, res) => {
  res.json(getBookings());
});

app.post("/api/bookings", (req, res) => {
  try {
    const booking = createBooking(req.body || {});
    res.status(201).json(booking);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/bookings/:id/cancel", (req, res) => {
  try {
    const booking = cancelBooking(req.params.id);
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
