import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initialFlights } from "../src/data/flights.js";
import { hashPassword, verifyPassword, makeToken } from "./auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, "data", "db.json");

const SEAT_ROWS = 8;
const SEAT_LETTERS = ["A", "B", "C", "D"];
const ALL_SEATS = [];
for (let row = 1; row <= SEAT_ROWS; row += 1) {
  for (const letter of SEAT_LETTERS) ALL_SEATS.push(`${row}${letter}`);
}

function emptyData() {
  return { bookings: [], ratings: {}, users: [], sessions: {}, reviews: [] };
}

function ensureFile() {
  if (fs.existsSync(DATA_FILE)) return;
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(emptyData(), null, 2));
}

function read() {
  ensureFile();
  try {
    return { ...emptyData(), ...JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) };
  } catch {
    return emptyData();
  }
}

function write(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function publicUser(user) {
  if (!user) return null;
  return { id: user.id, name: user.name, email: user.email };
}

export function getFlights() {
  const data = read();
  const bookings = data.bookings || [];
  const reviews = data.reviews || [];

  return initialFlights.map((flight) => {
    const custom = data.ratings?.[flight.id] || {};
    const flightReviews = reviews.filter((r) => r.flightId === flight.id);
    const ratingCount = (flight.ratingCount || 0) + (custom.count || 0) + flightReviews.length;
    const totalScore =
      flight.rating * (flight.ratingCount || 0) +
      (custom.total || 0) +
      flightReviews.reduce((sum, r) => sum + Number(r.rating), 0);
    const rating = ratingCount ? Math.round((totalScore / ratingCount) * 10) / 10 : flight.rating;

    const bookedSeats = bookings
      .filter((b) => b.flightId === flight.id && b.status === "Confirmed")
      .reduce((sum, b) => sum + Number(b.passengers || 0), 0);

    return {
      ...flight,
      rating,
      ratingCount,
      reviewCount: flightReviews.length,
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

export function getBookings(userId) {
  const bookings = read().bookings || [];
  return userId
    ? bookings.filter((b) => b.userId === userId)
    : bookings.filter((b) => !b.userId);
}

function contactFrom(input) {
  const email = String(input?.email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Please enter a valid email address");

  const paymentMethod = String(input?.paymentMethod || "card").trim().toLowerCase();
  if (!["card", "paypal", "mobile"].includes(paymentMethod)) throw new Error("Unsupported payment method");

  return { email, paymentMethod };
}

function detailsFor(flightId, passengerDetails, passengers) {
  const details = Array.isArray(passengerDetails)
    ? passengerDetails.slice(0, passengers).map((p) => ({
        name: String(p?.name || "").trim(),
        seat: String(p?.seat || "").trim().toUpperCase(),
      }))
    : [];

  if (details.length !== passengers) throw new Error("Please provide details for every passenger");
  if (details.some((p) => !p.name)) throw new Error("Every passenger needs a name");

  const seats = details.map((p) => p.seat);
  const available = new Set(getSeats(flightId).filter((s) => !s.taken).map((s) => s.seat));
  if (new Set(seats).size !== seats.length || seats.some((s) => !available.has(s))) {
    throw new Error("Please choose available, distinct seats for every passenger");
  }

  return { passengerDetails: details, seats };
}

function makeLeg(flight, { passengers, passengerDetails, seats, email, paymentMethod, user, extra = {} }) {
  return {
    id: "BK-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
    userId: user?.id || null,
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
    email,
    status: "Confirmed",
    bookedAt: new Date().toISOString(),
    ...extra,
  };
}

export function createBooking(input, user) {
  const flight = getFlights().find((f) => f.id === input?.flightId);
  if (!flight) throw new Error("Flight not found");

  const passengers = Number(input.passengers);
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > flight.seatsAvailable) {
    throw new Error(`You can book between 1 and ${flight.seatsAvailable} seat(s)`);
  }

  const { email, paymentMethod } = contactFrom(input);
  const details = detailsFor(flight.id, input.passengerDetails, passengers);
  const booking = makeLeg(flight, { passengers, ...details, email, paymentMethod, user });

  const data = read();
  data.bookings = [booking, ...(data.bookings || [])];
  write(data);
  return booking;
}

export function createRoundTripBooking(input, user) {
  const flights = getFlights();
  const outbound = flights.find((f) => f.id === input?.outboundFlightId);
  const returning = flights.find((f) => f.id === input?.returnFlightId);
  if (!outbound || !returning) throw new Error("Outbound or return flight not found");
  if (outbound.id === returning.id) throw new Error("Choose two different flights for a round trip");

  const passengers = Number(input.passengers);
  if (!Number.isInteger(passengers) || passengers < 1) throw new Error("Please book at least 1 seat");
  if (passengers > outbound.seatsAvailable || passengers > returning.seatsAvailable) {
    throw new Error("Not enough seats available on both flights");
  }

  const { email, paymentMethod } = contactFrom(input);
  const outboundDetails = detailsFor(outbound.id, input.outboundPassengerDetails, passengers);
  const returnDetails = detailsFor(returning.id, input.returnPassengerDetails, passengers);

  const tripId = "TR-" + Math.random().toString(36).slice(2, 8).toUpperCase();
  const shared = { passengers, email, paymentMethod, user };
  const outboundBooking = makeLeg(outbound, {
    ...shared,
    ...outboundDetails,
    extra: { tripId, tripType: "round-trip", leg: "outbound" },
  });
  const returnBooking = makeLeg(returning, {
    ...shared,
    ...returnDetails,
    extra: { tripId, tripType: "round-trip", leg: "return" },
  });

  const data = read();
  data.bookings = [returnBooking, outboundBooking, ...(data.bookings || [])];
  write(data);

  return {
    tripId,
    outbound: outboundBooking,
    return: returnBooking,
    total: outboundBooking.total + returnBooking.total,
    email,
  };
}

export function cancelBooking(id, user) {
  const data = read();
  const booking = (data.bookings || []).find((b) => b.id === id);
  if (!booking) throw new Error("Booking not found");
  if (user && booking.userId !== user.id) throw new Error("Not allowed to cancel this booking");
  if (!user && booking.userId) throw new Error("Log in to cancel this booking");
  if (booking.status === "Cancelled") throw new Error("Booking is already cancelled");

  booking.status = "Cancelled";
  booking.cancelledAt = new Date().toISOString();
  write(data);
  return booking;
}

export function addRating(flightId, value) {
  const score = Number(value);
  if (!Number.isInteger(score) || score < 1 || score > 5) throw new Error("Rating must be a whole number between 1 and 5");
  if (!getFlights().some((f) => f.id === flightId)) throw new Error("Flight not found");

  const data = read();
  const ratings = data.ratings || {};
  const current = ratings[flightId] || { count: 0, total: 0 };
  ratings[flightId] = { count: current.count + 1, total: current.total + score };
  data.ratings = ratings;
  write(data);
  return getFlights().find((f) => f.id === flightId);
}

export function getReviews(flightId) {
  const reviews = read().reviews || [];
  return flightId ? reviews.filter((r) => r.flightId === flightId) : reviews;
}

export function createReview(flightId, input, user) {
  const score = Number(input?.rating);
  const text = String(input?.text || "").trim();
  if (!Number.isInteger(score) || score < 1 || score > 5) throw new Error("Rating must be between 1 and 5");
  if (text.length < 3 || text.length > 1000) throw new Error("Review must be between 3 and 1000 characters");
  if (!getFlights().some((f) => f.id === flightId)) throw new Error("Flight not found");

  const data = read();
  const reviews = data.reviews || [];
  const existing = user ? reviews.find((r) => r.flightId === flightId && r.userId === user.id) : null;
  const review = {
    id: existing?.id || "RV-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
    flightId,
    userId: user?.id || null,
    author: user?.name || String(input?.author || "Anonymous").trim() || "Anonymous",
    rating: score,
    text,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (existing) data.reviews = reviews.map((r) => (r.id === existing.id ? review : r));
  else data.reviews = [review, ...reviews];
  write(data);
  return review;
}

export function signup(input) {
  const data = read();
  const name = String(input?.name || "").trim();
  const email = String(input?.email || "").trim().toLowerCase();
  const password = String(input?.password || "");

  if (name.length < 2) throw new Error("Please enter your name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Please enter a valid email");
  if (password.length < 6) throw new Error("Password must be at least 6 characters");
  if ((data.users || []).some((u) => u.email === email)) throw new Error("An account with this email already exists");

  const user = { id: "US-" + Math.random().toString(36).slice(2, 9).toUpperCase(), name, email, passwordHash: hashPassword(password) };
  data.users = [...(data.users || []), user];
  const token = makeToken();
  data.sessions = { ...(data.sessions || {}), [token]: user.id };
  write(data);
  return { token, user: publicUser(user) };
}

export function login(input) {
  const data = read();
  const email = String(input?.email || "").trim().toLowerCase();
  const password = String(input?.password || "");
  const user = (data.users || []).find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) throw new Error("Invalid email or password");

  const token = makeToken();
  data.sessions = { ...(data.sessions || {}), [token]: user.id };
  write(data);
  return { token, user: publicUser(user) };
}

export function userFromToken(token) {
  if (!token) return null;
  const data = read();
  const userId = data.sessions?.[token];
  if (!userId) return null;
  return publicUser((data.users || []).find((u) => u.id === userId));
}

export function logout(token) {
  if (!token) return;
  const data = read();
  if (!data.sessions) return;
  delete data.sessions[token];
  write(data);
}
