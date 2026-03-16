import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Products
export const getProducts = () => api.get('/products').then(r => r.data);
export const searchProducts = (query) => api.get(`/products/search?q=${encodeURIComponent(query)}`).then(r => r.data);
export const getProduct = (id) => api.get(`/products/${id}`).then(r => r.data);
export const createProduct = (data) => api.post('/products', data).then(r => r.data);
export const updateProduct = (id, data) => api.put(`/products/${id}`, data).then(r => r.data);
export const deleteProduct = (id) => api.delete(`/products/${id}`).then(r => r.data);

// Transactions
export const createTransaction = (data) => api.post('/transactions', data).then(r => r.data);
export const getTransactions = () => api.get('/transactions').then(r => r.data);
export const getTransaction = (id) => api.get(`/transactions/${id}`).then(r => r.data);
export const updateTransaction = (id, data) => api.patch(`/transactions/${id}`, data).then(r => r.data);

// Reports
export const getReportSummary = () => api.get('/reports/summary').then(r => r.data);
export const getSalesTrend = () => api.get('/reports/sales-trend').then(r => r.data);
export const getInventoryReport = () => api.get('/reports/inventory').then(r => r.data);
export const getTopProducts = () => api.get('/reports/top-products').then(r => r.data);
export const getSalesByPayment = () => api.get('/reports/sales-by-payment').then(r => r.data);

// Stock Movements (ledger)
export const getStockMovements = (productId, limit = 100) =>
  api.get(`/stock-movements${productId ? `?product_id=${productId}&limit=${limit}` : `?limit=${limit}`}`).then(r => r.data);
export const createStockMovement = (data) => api.post('/stock-movements', data).then(r => r.data);

// Customers
export const getCustomers = () => api.get('/customers').then(r => r.data);

// Auth / Users
export const login = (username, password) => api.post('/auth/login', { username, password }).then(r => r.data);
export const getUsers = () => api.get('/auth/users').then(r => r.data);
export const createUser = (data) => api.post('/auth/users', data).then(r => r.data);
export const updateUser = (id, data) => api.put(`/auth/users/${id}`, data).then(r => r.data);
export const deleteUser = (id) => api.delete(`/auth/users/${id}`).then(r => r.data);

export default api;
