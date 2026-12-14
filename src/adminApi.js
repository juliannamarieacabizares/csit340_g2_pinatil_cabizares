import { request } from "./apiClient.js";

export function getPendingCancellations() {
  return request("/api/admin/cancellations/pending");
}

export function getRefundHistory(page = 0) {
  return request(`/api/admin/payments/refunds/history?page=${page}`);
}

export function getPendingRefunds() {
  return request("/api/admin/payments/refunds");
}
export function completeRefund(id) {
  return request(`/api/admin/payments/${id}/refund`, { method: "PUT" });
}

export function getPendingPayments() {
  return request("/api/admin/payments/pending");
}

export function confirmPayment(paymentId) {
  return request(`/api/admin/payments/${paymentId}/confirm`, { method: "PUT" });
}

export function rejectPayment(paymentId) {
  return request(`/api/admin/payments/${paymentId}/reject`, { method: "PUT" });
}

export function approveCancellation(cancellationId) {
  return request(`/api/admin/cancellations/${cancellationId}/approve`, {
    method: "PUT",
  });
}

export function rejectCancellation(cancellationId) {
  return request(`/api/admin/cancellations/${cancellationId}/reject`, {
    method: "PUT",
  });
}

export function adminGetCourts() {
  return request("/api/admin/courts");
}

export function adminCreateCourt(courtData) {
  return request("/api/admin/courts", {
    method: "POST",
    body: JSON.stringify(courtData),
  });
}

export function adminUpdateCourt(courtId, courtData) {
  return request(`/api/admin/courts/${courtId}`, {
    method: "PUT",
    body: JSON.stringify(courtData),
  });
}

export function adminUpdateCourtStatus(courtId, status) {
  return request(`/api/admin/courts/${courtId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function adminGetEquipment() {
  return request("/api/admin/equipment");
}

export function adminCreateEquipment(equipmentData) {
  return request("/api/admin/equipment", {
    method: "POST",
    body: JSON.stringify(equipmentData),
  });
}

export function adminUpdateEquipment(equipmentId, equipmentData) {
  return request(`/api/admin/equipment/${equipmentId}`, {
    method: "PUT",
    body: JSON.stringify(equipmentData),
  });
}

export function adminUpdateEquipmentStatus(equipmentId, status) {
  return request(`/api/admin/equipment/${equipmentId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function adminDeleteEquipment(equipmentId) {
  return request(`/api/admin/equipment/${equipmentId}`, { method: "DELETE" });
}

export const getCourtClosures = () => request("/api/admin/court-closures");
export const saveCourtClosure = (id, data) =>
  request("/api/admin/court-closures" + (id == null ? "" : `/${id}`), {
    method: id == null ? "POST" : "PUT",
    body: JSON.stringify(data),
  });
export const deleteCourtClosure = (id) =>
  request(`/api/admin/court-closures/${id}`, { method: "DELETE" });

export function getAdminReservations(filters = {}, page = 0) {
  const params = new URLSearchParams({ page: String(page) });
  for (const [key, value] of Object.entries(filters))
    if (value !== "" && value != null) params.set(key, value);
  return request(`/api/admin/bookings?${params}`);
}

export const createWalkIn = (booking, expectedAmount) =>
  request("/api/admin/bookings/walk-in", {
    method: "POST",
    body: JSON.stringify({ booking, expectedAmount }),
  });
export const recordCash = (id, expectedAmount) =>
  request(`/api/admin/bookings/${id}/cash`, {
    method: "POST",
    body: JSON.stringify({ expectedAmount }),
  });

export const cancelByFacility = (id, reason) =>
  request(`/api/admin/cancellations/booking/${id}`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
