async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  health: () => request("/api/health"),
  getFlights: () => request("/api/flights"),
  getSeats: (flightId) => request(`/api/flights/${encodeURIComponent(flightId)}/seats`),
  getBookings: () => request("/api/bookings"),
  createBooking: (payload) =>
    request("/api/bookings", { method: "POST", body: JSON.stringify(payload) }),
  cancelBooking: (id) =>
    request(`/api/bookings/${encodeURIComponent(id)}/cancel`, { method: "POST" }),
  rateFlight: (id, rating) =>
    request(`/api/flights/${encodeURIComponent(id)}/ratings`, {
      method: "POST",
      body: JSON.stringify({ rating }),
    }),
  getRecommendations: (text) =>
    request("/api/recommendations", {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
};
