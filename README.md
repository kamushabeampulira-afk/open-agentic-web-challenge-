# SkyBook

A simple flight booking web app starter built for the [Cognizant Agentic Web Hackathon](https://cognizant-agenticweb.devpost.com/).

SkyBook helps people:
- **Browse available flights** (search by origin, destination, and date)
- **Compare flights** by price, rating, and seat availability
- **See ratings** from travelers to pick the right option
- **Book flights** and manage bookings (saved locally in the browser)

## Demo features (starter)

- Flight search and filters (from / to / date)
- Sort by recommended, price, top rated, or seats
- Flight cards with route, times, duration, price, seats left, and ratings
- Rate-a-flight control (updates rating locally)
- Booking form with confirmation and booking reference
- "My Bookings" page with cancellation support
- Responsive UI

## Tech stack

- **React + Vite** (frontend)
- Local mock data (`src/data/flights.js`) for flights
- `localStorage` for persisting bookings and rating updates

## Getting started

### Prerequisites
- Node.js 18+ (Node 20+ recommended)
- npm

### Run locally

```bash
npm install
npm run dev
```

Then open the URL shown in the terminal (usually `http://localhost:5173`).

### Build

```bash
npm run build
npm run preview
```

## Project structure

```text
src/
  data/
    flights.js      # Mock flight data (starter dataset)
  App.jsx           # Main app UI and booking logic
  App.css           # App styles
  index.css         # Global styles
  main.jsx          # React entry point
```

## Next steps / ideas

- Connect a real flights API or backend service
- Add user authentication
- Add real reviews/comments (not just ratings)
- Add round-trip and multi-city search
- Add seat selection and payment flow
- Add filters for airline, stops, price range, and departure time
- Deploy (Vercel/Netlify) and add a live demo link

## Team

Built by the SkyBook team for the hackathon.
