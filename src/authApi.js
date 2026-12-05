const apiBaseUrl =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:8080`;

// Shared by authApi.js and playerApi.js: session cookie + the server's error text.
export async function request(path, options = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  const contentType = response.headers.get('content-type');
  const data = contentType?.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const error = new Error(
      typeof data === 'string'
        ? data || 'Request failed.'
        : data.detail || data.message || data.error || 'Request failed.'
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

export function registerAccount(accountData) {
  return request('/api/users/register', {
    method: 'POST',
    body: JSON.stringify(accountData),
  });
}

export function login(credentials) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export function getCurrentUser() {
  return request('/api/auth/me');
}

export function logout() {
  return request('/api/auth/logout', {
    method: 'POST',
  });
}

export function requestPasswordReset(email) {
  return request('/api/auth/password-reset/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function completePasswordReset(token, newPassword) {
  return request('/api/auth/password-reset/complete', {
    method: 'POST',
    body: JSON.stringify({ token, password: newPassword }),
  });
}

export function updateProfile(profileData) {
  return request('/api/users/profile', {
    method: 'PUT',
    body: JSON.stringify(profileData),
  });
}

export function changePassword(passwordData) {
  return request('/api/users/password', {
    method: 'PUT',
    body: JSON.stringify(passwordData),
  });
}

export function listItems(search = '', page = 0, size = 10) {
  const params = new URLSearchParams({
    search,
    page: String(page),
    size: String(size),
  });

  return request(`/api/items?${params.toString()}`);
}

export function createItem(itemData) {
  return request('/api/items', {
    method: 'POST',
    body: JSON.stringify(itemData),
  });
}

export function updateItem(itemId, itemData) {
  return request(`/api/items/${itemId}`, {
    method: 'PUT',
    body: JSON.stringify(itemData),
  });
}

export function deleteItem(itemId) {
  return request(`/api/items/${itemId}`, {
    method: 'DELETE',
  });
}

export function getMyBookings() {
  return request('/api/bookings/my-bookings');
}

export function requestBookingCancellation(bookingId, reason) {
  return request(`/api/bookings/${bookingId}/cancellation`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function getMyCancellations() {
  return request('/api/bookings/my-cancellations');
}

export function getPendingCancellations() {
  return request('/api/admin/cancellations/pending');
}

export function getRefundHistory(page = 0) { return request(`/api/admin/payments/refunds/history?page=${page}`); }

export function getPendingRefunds() { return request('/api/admin/payments/refunds'); }
export function completeRefund(id) { return request(`/api/admin/payments/${id}/refund`, { method: 'PUT' }); }

export function getPendingPayments() {
  return request('/api/admin/payments/pending');
}

export function confirmPayment(paymentId) {
  return request(`/api/admin/payments/${paymentId}/confirm`, { method: 'PUT' });
}

export function rejectPayment(paymentId) {
  return request(`/api/admin/payments/${paymentId}/reject`, { method: 'PUT' });
}

export function approveCancellation(cancellationId) {
  return request(`/api/admin/cancellations/${cancellationId}/approve`, {
    method: 'PUT',
  });
}

export function rejectCancellation(cancellationId) {
  return request(`/api/admin/cancellations/${cancellationId}/reject`, {
    method: 'PUT',
  });
}

export function adminGetCourts() {
  return request('/api/admin/courts');
}

export function adminCreateCourt(courtData) {
  return request('/api/admin/courts', {
    method: 'POST',
    body: JSON.stringify(courtData),
  });
}

export function adminUpdateCourt(courtId, courtData) {
  return request(`/api/admin/courts/${courtId}`, {
    method: 'PUT',
    body: JSON.stringify(courtData),
  });
}

export function adminUpdateCourtStatus(courtId, status) {
  return request(`/api/admin/courts/${courtId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function adminGetEquipment() {
  return request('/api/admin/equipment');
}

export function adminCreateEquipment(equipmentData) {
  return request('/api/admin/equipment', {
    method: 'POST',
    body: JSON.stringify(equipmentData),
  });
}

export function adminUpdateEquipment(equipmentId, equipmentData) {
  return request(`/api/admin/equipment/${equipmentId}`, {
    method: 'PUT',
    body: JSON.stringify(equipmentData),
  });
}

export function adminUpdateEquipmentStatus(equipmentId, status) {
  return request(`/api/admin/equipment/${equipmentId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function adminDeleteEquipment(equipmentId) {
  return request(`/api/admin/equipment/${equipmentId}`, { method: 'DELETE' });
}
