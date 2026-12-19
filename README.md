# SkyBook

A flight booking web app starter built for the [Cognizant Agentic Web Hackathon](https://cognizant-agenticweb.devpost.com/).

SkyBook helps people:
- **Browse available flights** (search by origin, destination, and date)
- **Compare flights** by price, rating, and seat availability
- **See ratings** from travelers to pick the right option
- **Book flights** and manage bookings through a real API

## Demo features

- Flight search and filters (from / to / date, one-way/round-trip)
- Extra filters: airline, max price, departure time, minimum rating, stops
- Sort by recommended, price, top rated, or seats
- **Agentic Smart Flight Finder**: describe preferences in plain English (budget, rating, route, airline, time of day) and get ranked recommendations with reasons
- Flight cards with route, times, duration, price, seats left, and ratings
- Rate-a-flight control (saved by the API)
- Richer 3-step booking flow:
  - Passenger details and contact email
  - Seat selection map with taken/available seats
  - Mock payment method (card / PayPal / mobile money)
- Confirmation receipt with booking reference and assigned seats
- "My Bookings" page with cancellation support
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
| GET | `/api/bookings` | List bookings |
| POST | `/api/bookings` | Create booking (`flightId`, `passengers`, `email`, `paymentMethod`, `passengerDetails`) |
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
  recommendations.js# Preference parsing + recommendation scoring
  store.js          # Data/persistence helpers
  data/db.json      # Runtime data (gitignored)
```

## Next steps / ideas

- Add user authentication
- Add real reviews/comments (not just ratings)
- Add round-trip and multi-city search
- Add seat selection and payment flow
- Add filters for airline, stops, price range, and departure time
- Deploy to a host that supports the Node server (Render/Railway/Fly.io)

## Team

Built by the SkyBook team for the hackathon.
