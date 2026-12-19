import { getFlights } from "./store.js";

const CITY_HINTS = [
  "New York", "London", "Paris", "Tokyo", "Chicago", "Miami",
  "Dubai", "Singapore", "San Francisco", "Los Angeles", "JFK",
  "LHR", "CDG", "HND", "ORD", "MIA", "DXB", "SIN", "SFO", "LAX",
];

const AIRLINE_HINTS = ["SkyWings", "BlueJet", "AeroNova", "SunRoute", "GlobeAir"];

export function parsePreferences(text) {
  const raw = String(text || "");
  const lower = raw.toLowerCase();
  const prefs = {
    from: "",
    to: "",
    maxPrice: null,
    minRating: null,
    airline: "",
    timeOfDay: "any",
  };

  const mentionedCities = CITY_HINTS.filter((city) => lower.includes(city.toLowerCase()));
  const fromMatch = lower.match(/\bfrom\s+([a-z]+(?:\s+[a-z]+)?)(?=\s+to\b|\s+under\b|\s*,|$)/);
  const toMatch = lower.match(/\bto\s+([a-z]+(?:\s+[a-z]+)?)(?=\s+under\b|\s+with\b|\s+rating\b|\s*,|$)/);
  if (fromMatch) {
    const found = CITY_HINTS.find((c) => c.toLowerCase().startsWith(fromMatch[1].trim()));
    if (found) prefs.from = found;
  }
  if (toMatch) {
    const found = CITY_HINTS.find((c) => c.toLowerCase().startsWith(toMatch[1].trim()));
    if (found) prefs.to = found;
  }
  if (!prefs.from && !prefs.to && mentionedCities.length === 2) {
    prefs.from = mentionedCities[0];
    prefs.to = mentionedCities[1];
  }

  const budgetMatch = lower.match(/(?:under|below|max(?:imum)?|less than)\s*\$\s*(\d{2,5})/) ||
    lower.match(/(?:under|below|max(?:imum)?|less than)\s+(\d{2,5})/) ||
    lower.match(/\$\s*(\d{2,5})/);
  if (budgetMatch) prefs.maxPrice = Number(budgetMatch[1]);

  const ratingMatch = lower.match(/(?:rating|rated|at least)\s*(\d(?:\.\d)?)/);
  if (ratingMatch) prefs.minRating = Number(ratingMatch[1]);

  const airline = AIRLINE_HINTS.find((a) => lower.includes(a.toLowerCase()));
  if (airline) prefs.airline = airline;

  if (/morning|early|before noon/.test(lower)) prefs.timeOfDay = "morning";
  else if (/afternoon/.test(lower)) prefs.timeOfDay = "afternoon";
  else if (/evening|night|late/.test(lower)) prefs.timeOfDay = "evening";

  return prefs;
}

function hourOf(time) {
  return Number(String(time).split(":")[0]);
}

function matchesTime(flight, timeOfDay) {
  const hour = hourOf(flight.departure);
  if (timeOfDay === "morning") return hour >= 5 && hour < 12;
  if (timeOfDay === "afternoon") return hour >= 12 && hour < 18;
  if (timeOfDay === "evening") return hour >= 18 || hour < 5;
  return true;
}

export function recommendFlights(prefs) {
  const all = getFlights();
  const filters = prefs || {};

  let pool = all.filter((f) => {
    if (filters.from && !(f.from.toLowerCase().includes(filters.from.toLowerCase()) || f.fromCode.toLowerCase().includes(filters.from.toLowerCase()))) return false;
    if (filters.to && !(f.to.toLowerCase().includes(filters.to.toLowerCase()) || f.toCode.toLowerCase().includes(filters.to.toLowerCase()))) return false;
    if (filters.maxPrice && f.price > Number(filters.maxPrice)) return false;
    if (filters.minRating && f.rating < Number(filters.minRating)) return false;
    if (filters.airline && !f.airline.toLowerCase().includes(String(filters.airline).toLowerCase())) return false;
    if (!matchesTime(f, filters.timeOfDay || "any")) return false;
    return f.seatsAvailable > 0;
  });

  let usedFallback = false;
  if (pool.length === 0) {
    usedFallback = true;
    pool = all.filter((f) => f.seatsAvailable > 0);
  }

  const maxPrice = Math.max(...all.map((f) => f.price));
  const scored = pool.map((f) => {
    const value = 1 - f.price / maxPrice;
    const quality = f.rating / 5;
    const demand = Math.min(f.seatsAvailable, 30) / 30;
    const score = Math.round((value * 0.4 + quality * 0.45 + demand * 0.15) * 100);
    const reasons = [];
    if (f.rating >= 4.5) reasons.push("highly rated");
    if (f.price <= maxPrice * 0.4) reasons.push("great value");
    if (f.seatsAvailable <= 10) reasons.push("limited seats left");
    if (filters.timeOfDay && filters.timeOfDay !== "any") reasons.push(`matches ${filters.timeOfDay} preference`);
    if (reasons.length === 0) reasons.push("good overall balance");
    return { ...f, score, reasons };
  });

  return {
    preferences: filters,
    usedFallback,
    results: scored.sort((a, b) => b.score - a.score).slice(0, 3),
  };
}
