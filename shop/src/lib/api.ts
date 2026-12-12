import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export const api = axios.create({
  baseURL: `${API_URL}/api/shop`,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('shop_token') : null;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// No global 401 redirect here (unlike the staff CRM client) — the storefront
// is fully browsable without login; only checkout/account pages care.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('shop_token');
      localStorage.removeItem('shop_customer');
    }
    return Promise.reject(err);
  }
);

export const shopAuth = {
  register: (data: Record<string, unknown>) => api.post('/auth/register', data),
  login: (phone: string, password: string) => api.post('/auth/login', { phone, password }),
  me: () => api.get('/auth/me'),
};

export const shopProducts = {
  list: (params?: Record<string, unknown>) => api.get('/products', { params }),
  get: (id: string) => api.get(`/products/${id}`),
  top: () => api.get('/products/top'),
  random: (limit?: number) => api.get('/products/random', { params: { limit } }),
};

export const shopCategories = {
  list: () => api.get('/categories'),
};

export const shopSettings = {
  get: () => api.get('/settings'),
};

export const shopOrders = {
  create: (data: Record<string, unknown>) => api.post('/orders', data),
  list: (params?: Record<string, unknown>) => api.get('/orders', { params }),
  get: (id: string) => api.get(`/orders/${id}`),
  download: (orderId: string, productId: string) => api.get(`/orders/${orderId}/download/${productId}`),
};
