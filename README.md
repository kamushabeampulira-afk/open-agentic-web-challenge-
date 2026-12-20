# SkyBook

A flight booking web app starter built for the [Cognizant Agentic Web Hackathon](https://cognizant-agenticweb.devpost.com/).

SkyBook helps people:
- **Browse available flights** (search by origin, destination, and date)
- **Compare flights** by price, rating, and seat availability
- **See ratings and real reviews** from travelers to pick the right option
- **Book flights** and manage bookings through a real API
- **Create an account** to keep bookings and reviews tied to you

## Demo features

- Flight search and filters (from / to / date)
- Functional round-trip search: outbound and matching return flights are shown as separate legs
- Combined round-trip booking: select both legs, choose seats for each, and pay once
- Extra filters: airline, max price, departure time, minimum rating, stops
- Sort by recommended, price, top rated, or seats
- **Agentic Smart Flight Finder**: describe preferences in plain English (budget, rating, route, airline, time of day) and get ranked recommendations with reasons
- Flight cards with route, times, duration, price, seats left, and ratings
- Traveler reviews with star ratings and comments (guests or logged-in users)
- Lightweight accounts: sign up / log in, token sessions, per-user bookings
- Richer 3-step booking flow:
  - Passenger details and contact email
  - Seat selection map with taken/available seats (both legs for round trips)
  - Mock payment method (card / PayPal / mobile money)
- One payment and one confirmation for a round trip, with a shared trip reference
- Confirmation receipt with booking reference and assigned seats
- "My Bookings" page groups round-trip legs and supports per-leg cancellation
- Responsive UI

## Tech stack

- **React + Vite** (frontend)
- **Express** (backend API)
- JSON file persistence (`server/data/db.json`, created automatically at runtime)
- Mock flight catalog (`src/data/flights.js`)

## Getting started

### Prerequisites
- Node.js 18+ (Node 20+ recommended)
- npm

### Run locally (frontend + API together)

```bash
npm install
npm run dev
```

Frontend: `http://localhost:5173`  
API: `http://localhost:4000/api/health`  
Vite proxies `/api` calls to the Express server.

### Production build / single server

```bash
npm run build
npm start
```

Then open `http://localhost:4000`.

## API endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| GET | `/api/flights` | List flights with live ratings/seats |
| GET | `/api/flights/:id/seats` | Seat map availability for a flight |
| GET | `/api/flights/:id/reviews` | List reviews for a flight |
| POST | `/api/flights/:id/reviews` | Add a review (`rating`, `text`, optional `author`) |
| POST | `/api/auth/signup` | Create account (`name`, `email`, `password`) → `{ token, user }` |
| POST | `/api/auth/login` | Log in (`email`, `password`) → `{ token, user }` |
| POST | `/api/auth/logout` | Invalidate the current session token |
| GET | `/api/auth/me` | Get the current user from `Authorization: Bearer <token>` |
| GET | `/api/bookings` | List bookings (current user's bookings when logged in, guest bookings otherwise) |
| POST | `/api/bookings` | Create booking (`flightId`, `passengers`, `email`, `paymentMethod`, `passengerDetails`) |
| POST | `/api/bookings/round-trip` | Create round trip (`outboundFlightId`, `returnFlightId`, `passengers`, `email`, `paymentMethod`, `outboundPassengerDetails`, `returnPassengerDetails`) → `{ tripId, outbound, return, total }` |
| POST | `/api/bookings/:id/cancel` | Cancel a booking |
| POST | `/api/flights/:id/ratings` | Add rating (`rating`: 1–5) |
| POST | `/api/recommendations` | Agentic recommendations (`text` prompt or structured `preferences`) |

## Project structure

```text
src/
  api.js            # Frontend API client
  components/
    RecommendationsPanel.jsx # Agentic flight finder UI
  data/flights.js   # Starter flight catalog
  App.jsx           # Main app UI and booking logic
  App.css           # App styles
  index.css         # Global styles
  main.jsx          # React entry point
server/
  index.js          # Express API server + serves production build
  auth.js           # Password hashing and session token helpers
  recommendations.js# Preference parsing + recommendation scoring
  store.js          # Data/persistence helpers (users, sessions, reviews, bookings)
  data/db.json      # Runtime data (gitignored)
```

## Next steps / ideas

- Add multi-city search
- Add real payment provider integration
- Deploy to a host that supports the Node server (Render/Railway/Fly.io)

## Team

Built by the SkyBook team for the hackathon.
