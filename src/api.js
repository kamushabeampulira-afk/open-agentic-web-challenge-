const TOKEN_KEY = "skybook_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const { headers = {}, ...rest } = options;
  const token = getToken();
  const res = await fetch(path, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  health: () => request("/api/health"),

  signup: (payload) =>
    request("/api/auth/signup", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload) =>
    request("/api/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  logout: () => request("/api/auth/logout", { method: "POST" }),
  me: () => request("/api/auth/me"),

  getFlights: () => request("/api/flights"),
  getSeats: (flightId) => request(`/api/flights/${encodeURIComponent(flightId)}/seats`),

  getBookings: () => request("/api/bookings"),
  createBooking: (payload) =>
    request("/api/bookings", { method: "POST", body: JSON.stringify(payload) }),
  createRoundTripBooking: (payload) =>
    request("/api/bookings/round-trip", { method: "POST", body: JSON.stringify(payload) }),
  cancelBooking: (id) =>
    request(`/api/bookings/${encodeURIComponent(id)}/cancel`, { method: "POST" }),

  rateFlight: (id, rating) =>
    request(`/api/flights/${encodeURIComponent(id)}/ratings`, {
      method: "POST",
      body: JSON.stringify({ rating }),
    }),

  getReviews: (flightId) => request(`/api/flights/${encodeURIComponent(flightId)}/reviews`),
  createReview: (flightId, payload) =>
    request(`/api/flights/${encodeURIComponent(flightId)}/reviews`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getRecommendations: (text) =>
    request("/api/recommendations", {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
};
