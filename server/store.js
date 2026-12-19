import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initialFlights } from "../src/data/flights.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, "data", "db.json");

const SEAT_ROWS = 8;
const SEAT_LETTERS = ["A", "B", "C", "D"];
const ALL_SEATS = [];
for (let row = 1; row <= SEAT_ROWS; row += 1) {
  for (const letter of SEAT_LETTERS) ALL_SEATS.push(`${row}${letter}`);
}

function ensureFile() {
  if (fs.existsSync(DATA_FILE)) return;
  const seed = { bookings: [], ratings: {} };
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

export function getSeats(flightId) {
  const flight = getFlights().find((f) => f.id === flightId);
  if (!flight) throw new Error("Flight not found");

  const taken = new Set(
    (read().bookings || [])
      .filter((b) => b.flightId === flightId && b.status === "Confirmed")
      .flatMap((b) => (Array.isArray(b.seats) ? b.seats : []))
  );

  return ALL_SEATS.slice(0, flight.seatsAvailable + taken.size).map((seat) => ({
    seat,
    taken: taken.has(seat),
  }));
}

export function getBookings() {
  return read().bookings || [];
}

export function createBooking(input) {
  const data = read();
  const flight = getFlights().find((f) => f.id === input.flightId);
  if (!flight) throw new Error("Flight not found");

  const passengers = Number(input.passengers);
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > flight.seatsAvailable) {
    throw new Error(`You can book between 1 and ${flight.seatsAvailable} seat(s)`);
  }

  const passengerDetails = Array.isArray(input.passengerDetails)
    ? input.passengerDetails.slice(0, passengers).map((p) => ({
        name: String(p?.name || "").trim(),
        seat: String(p?.seat || "").trim().toUpperCase(),
      }))
    : [];

  if (passengerDetails.length !== passengers) {
    throw new Error("Please provide details for every passenger");
  }
  if (passengerDetails.some((p) => !p.name)) {
    throw new Error("Every passenger needs a name");
  }

  const seats = passengerDetails.map((p) => p.seat);
  const availableSeats = new Set(getSeats(flight.id).filter((s) => !s.taken).map((s) => s.seat));
  if (new Set(seats).size !== seats.length || seats.some((s) => !availableSeats.has(s))) {
    throw new Error("Please choose available, distinct seats for every passenger");
  }

  const contactEmail = String(input.email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    throw new Error("Please enter a valid email address");
  }

  const paymentMethod = String(input.paymentMethod || "card").trim().toLowerCase();
  if (!["card", "paypal", "mobile"].includes(paymentMethod)) {
    throw new Error("Unsupported payment method");
  }

  const booking = {
    id: "BK-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
    flightId: flight.id,
    airline: flight.airline,
    route: `${flight.fromCode} - ${flight.toCode}`,
    from: flight.from,
    to: flight.to,
    fromCode: flight.fromCode,
    toCode: flight.toCode,
    date: flight.date,
    departure: flight.departure,
    arrival: flight.arrival,
    passengers,
    passengerDetails,
    seats,
    payment: { method: paymentMethod, status: "Paid (demo)", last4: "4242" },
    total: flight.price * passengers,
    customerName: passengerDetails[0].name,
    email: contactEmail,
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
