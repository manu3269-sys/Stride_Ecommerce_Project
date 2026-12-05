// Keep JWT token strictly in JS memory (never localStorage/sessionStorage)
let memoryToken = null;

export function setAuthToken(token) {
  memoryToken = token;
}

export function getAuthToken() {
  return memoryToken;
}

async function req(url, init = {}) {
  const headers = new Headers(init.headers || {});
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(url, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => req('/api/health'),

  // Auth
  register: (body) =>
    req('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) =>
    req('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => req('/api/auth/me'),
  updateMe: (body) =>
    req('/api/auth/me', { method: 'PUT', body: JSON.stringify(body) }),

  adminStatus: () => req('/api/auth/admin/status'),
  adminBootstrap: (body) =>
    req('/api/auth/admin/bootstrap', { method: 'POST', body: JSON.stringify(body) }),
  adminLogin: (body) =>
    req('/api/auth/admin/login', { method: 'POST', body: JSON.stringify(body) }),

  // Catalogue
  listCategories: () => req('/api/categories'),
  createCategory: (body) =>
    req('/api/categories', { method: 'POST', body: JSON.stringify(body) }),
  deleteCategory: (id) => req(`/api/categories/${id}`, { method: 'DELETE' }),

  listProducts: (params) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.category) qs.set('category', params.category);
    if (params?.sort) qs.set('sort', params.sort);
    if (params?.inStock) qs.set('inStock', 'true');
    if (params?.includeDrafts) qs.set('includeDrafts', 'true');
    const qStr = qs.toString();
    return req(`/api/products${qStr ? `?${qStr}` : ''}`);
  },
  getProduct: (id) => req(`/api/products/${id}`),
  createProduct: (body) =>
    req('/api/products', { method: 'POST', body: JSON.stringify(body) }),
  updateProduct: (id, body) =>
    req(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteProduct: (id) => req(`/api/products/${id}`, { method: 'DELETE' }),
  postReview: (productId, body) =>
    req(`/api/products/${productId}/reviews`, { method: 'POST', body: JSON.stringify(body) }),

  // Addresses
  listAddresses: () => req('/api/addresses'),
  createAddress: (body) =>
    req('/api/addresses', { method: 'POST', body: JSON.stringify(body) }),
  updateAddress: (id, body) =>
    req(`/api/addresses/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteAddress: (id) => req(`/api/addresses/${id}`, { method: 'DELETE' }),

  // Cart & Wishlist
  getCart: () => req('/api/cart'),
  saveCart: (items) =>
    req('/api/cart', { method: 'PUT', body: JSON.stringify({ items }) }),
  clearCart: () => req('/api/cart', { method: 'DELETE' }),
  getWishlist: () => req('/api/wishlist'),
  toggleWishlist: (productId) =>
    req('/api/wishlist/toggle', {
      method: 'POST',
      body: JSON.stringify({ productId }),
    }),

  // Orders & Checkout
  checkout: (body) =>
    req('/api/orders/checkout', { method: 'POST', body: JSON.stringify(body) }),
  myOrders: () => req('/api/orders/my'),
  getOrder: (id) => req(`/api/orders/${id}`),
  cancelOrder: (id) => req(`/api/orders/${id}/cancel`, { method: 'PATCH' }),

  // Admin
  adminOverview: () => req('/api/admin/overview'),
  adminOrders: (status) =>
    req(`/api/admin/orders${status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : ''}`),
  adminUpdateOrderStatus: (id, status, note) =>
    req(`/api/admin/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    }),
};
