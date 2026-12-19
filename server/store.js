import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initialFlights } from "../src/data/flights.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, "data", "db.json");

function ensureFile() {
  if (fs.existsSync(DATA_FILE)) return;
  const seed = {
    bookings: [],
    ratings: {},
  };
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2));
}

function read() {
  ensureFile();
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    return { bookings: [], ratings: {} };
  }
}

function write(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

export function getFlights() {
  const data = read();
  const bookings = data.bookings || [];

  return initialFlights.map((flight) => {
    const custom = data.ratings?.[flight.id] || {};
    const ratingCount = (flight.ratingCount || 0) + (custom.count || 0);
    const totalScore = flight.rating * (flight.ratingCount || 0) + (custom.total || 0);
    const rating = ratingCount ? Math.round((totalScore / ratingCount) * 10) / 10 : flight.rating;

    const bookedSeats = bookings
      .filter((b) => b.flightId === flight.id && b.status === "Confirmed")
      .reduce((sum, b) => sum + Number(b.passengers || 0), 0);

    return {
      ...flight,
      rating,
      ratingCount,
      seatsAvailable: Math.max(0, flight.seatsAvailable - bookedSeats),
    };
  });
}

export function getBookings() {
  return read().bookings || [];
}

export function createBooking(input) {
  const data = read();
  const flights = getFlights();
  const flight = flights.find((f) => f.id === input.flightId);
  if (!flight) throw new Error("Flight not found");

  const passengers = Number(input.passengers);
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > flight.seatsAvailable) {
    throw new Error(`You can book between 1 and ${flight.seatsAvailable} seat(s)`);
  }

  const booking = {
    id: "BK-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
    flightId: flight.id,
    airline: flight.airline,
    route: `${flight.fromCode} → ${flight.toCode}`,
    from: flight.from,
    to: flight.to,
    date: flight.date,
    departure: flight.departure,
    arrival: flight.arrival,
    passengers,
    total: flight.price * passengers,
    customerName: String(input.customerName || "").trim(),
    email: String(input.email || "").trim(),
    status: "Confirmed",
    bookedAt: new Date().toISOString(),
  };

  data.bookings = [booking, ...(data.bookings || [])];
  write(data);
  return booking;
}

export function cancelBooking(id) {
  const data = read();
  const booking = (data.bookings || []).find((b) => b.id === id);
  if (!booking) throw new Error("Booking not found");
  if (booking.status === "Cancelled") throw new Error("Booking is already cancelled");

  booking.status = "Cancelled";
  booking.cancelledAt = new Date().toISOString();
  write(data);
  return booking;
}

export function addRating(flightId, value) {
  const score = Number(value);
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    throw new Error("Rating must be a whole number between 1 and 5");
  }

  const known = getFlights().some((f) => f.id === flightId);
  if (!known) throw new Error("Flight not found");

  const data = read();
  const ratings = data.ratings || {};
  const current = ratings[flightId] || { count: 0, total: 0 };
  ratings[flightId] = { count: current.count + 1, total: current.total + score };
  data.ratings = ratings;
  write(data);
  return getFlights().find((f) => f.id === flightId);
}
