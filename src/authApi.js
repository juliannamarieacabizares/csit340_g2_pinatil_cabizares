import { request } from './apiClient.js';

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
