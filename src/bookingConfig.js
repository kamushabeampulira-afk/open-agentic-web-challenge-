export const SEAT_ROWS = 8;
export const SEAT_LETTERS = ["A", "B", "C", "D"];

export function allSeats() {
  const seats = [];
  for (let row = 1; row <= SEAT_ROWS; row += 1) {
    for (const letter of SEAT_LETTERS) seats.push(`${row}${letter}`);
  }
  return seats;
}

export function occupiedSeats(flight, bookings) {
  return bookings
    .filter((b) => b.flightId === flight.id && b.status === "Confirmed")
    .flatMap((b) => (Array.isArray(b.seats) ? b.seats : []));
}
