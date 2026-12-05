import { request } from './apiClient.js';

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
