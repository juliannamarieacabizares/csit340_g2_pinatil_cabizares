// API calls for the player pages (schedule and booking).
// Uses the shared HTTP client.
import { request } from "./apiClient.js";

export const getCourts = () => request("/api/player/courts");

export const getScheduleAll = (date) =>
  request(`/api/player/schedule-all?date=${date}`);

// Court details, end time, max hours, court fee and equipment stock for one choice.
export function getBookingOptions({ courtId, date, startTime, hours }) {
  const params = new URLSearchParams({ courtId, date, startTime, hours });
  return request(`/api/player/booking-options?${params}`);
}

// payload: { courtId, date, startTime, hours, equipment: [{ equipmentId, quantity }] }
export function createBooking(payload) {
  return request("/api/player/bookings", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Booking summary, hold countdown, payment status and the GCash account.
export const getBooking = (bookingId) =>
  request(`/api/player/bookings/${bookingId}`);

// Sends the GCash reference number. The server sets the amount (full payment).
export function submitPayment(bookingId, referenceNumber) {
  return request(`/api/player/bookings/${bookingId}/payment`, {
    method: "POST",
    body: JSON.stringify({ referenceNumber }),
  });
}

// Public schedule and guest booking APIs.
export const getPublicCourts = () => request("/api/player/courts");

export const getPublicScheduleAll = (date) =>
  request(`/api/player/schedule-all?date=${date}`);

export function getGuestBookingOptions({ courtId, date, startTime, hours }) {
  const params = new URLSearchParams({
    courtId: String(courtId),
    date,
    startTime,
    hours: String(hours),
  });

  return request(`/api/guest/bookings/options?${params.toString()}`);
}

export function createGuestBooking(payload) {
  return request("/api/guest/bookings", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Guest token is sent only through the Authorization header, never the URL.
export function getGuestBooking(bookingId, guestAccessToken) {
  return request(`/api/guest/bookings/${bookingId}`, {
    headers: {
      Authorization: `Bearer ${guestAccessToken}`,
    },
  });
}

export function submitGuestPayment(
  bookingId,
  guestAccessToken,
  referenceNumber,
) {
  return request(`/api/guest/bookings/${bookingId}/payment`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${guestAccessToken}`,
    },
    body: JSON.stringify({ referenceNumber }),
  });
}

export function getMyBookings() {
  return request("/api/bookings/my-bookings");
}

export function requestBookingCancellation(bookingId, reason) {
  return request(`/api/bookings/${bookingId}/cancellation`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function getMyCancellations() {
  return request("/api/bookings/my-cancellations");
}

export const getGuestCancellation = (id, token) =>
  request(`/api/guest/bookings/${id}/cancellation`, {
    headers: { Authorization: `Bearer ${token}` },
  });
export const requestGuestCancellation = (id, token, reason) =>
  request(`/api/guest/bookings/${id}/cancellation`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ reason }),
  });
