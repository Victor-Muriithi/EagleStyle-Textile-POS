import axios from 'axios';

// In the packaged Electron app the page is served via file:// so relative /api URLs
// would resolve to file:///api/... instead of hitting the local backend.
const isElectronFile = typeof window !== 'undefined' && window.location.protocol === 'file:';
const API_BASE = import.meta.env.VITE_API_URL || (isElectronFile ? 'http://localhost:8765/api' : '/api');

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
export const deleteTransaction = (id) => api.delete(`/transactions/${id}`).then(r => r.data);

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

// Variants
export const getVariants = (product_id) => api.get(`/variants?product_id=${product_id}`).then(r => r.data);
export const createVariant = (data) => api.post('/variants', data).then(r => r.data);
export const updateVariant = (id, data) => api.put(`/variants/${id}`, data).then(r => r.data);
export const deleteVariant = (id) => api.delete(`/variants/${id}`).then(r => r.data);
export const addVariantStock = (id, quantity, reason, performed_by, stock_date) =>
  api.post(`/variants/${id}/add-stock`, { quantity, reason, performed_by, stock_date }).then(r => r.data);

// Material Lots
export const getMaterialLots = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return api.get(`/material-lots${qs ? `?${qs}` : ''}`).then(r => r.data);
};
export const getMaterialColors = (product_id) =>
  api.get(`/material-lots/colors?product_id=${product_id}`).then(r => r.data);
export const createMaterialLot = (data) => api.post('/material-lots', data).then(r => r.data);
export const updateMaterialLot = (id, data) => api.patch(`/material-lots/${id}`, data).then(r => r.data);

export const removeVariantStock = (id, quantity, reason, performed_by) =>
  api.post(`/variants/${id}/remove-stock`, { quantity, reason, performed_by }).then(r => r.data);

export const deductMaterialLot = (product_id, color, meters, reason) =>
  api.post('/material-lots/deduct', { product_id, color, meters, reason }).then(r => r.data);

// Piece Stock
export const getPieceStock = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return api.get(`/piece-stock${qs ? `?${qs}` : ''}`).then(r => r.data);
};
export const receivePieceStock = (data) => api.post('/piece-stock/receive', data).then(r => r.data);
export const deductPieceStock = (data) => api.post('/piece-stock/deduct', data).then(r => r.data);

// Stock Transfers
export const getStockTransfers = () => api.get('/stock-transfers').then(r => r.data);
export const createStockTransfer = (data) => api.post('/stock-transfers', data).then(r => r.data);

// Reports — Material
export const getMaterialStats = (month) =>
  api.get(`/reports/material-stats${month ? `?month=${month}` : ''}`).then(r => r.data);

// Reports — Daily & Monthly
export const getDailyReport = (date) =>
  api.get(`/reports/daily${date ? `?date=${date}` : ''}`).then(r => r.data);
export const getMonthlyReport = (month) =>
  api.get(`/reports/monthly${month ? `?month=${month}` : ''}`).then(r => r.data);

// Stock Additions (intake history)
export const getStockAdditions = (product_id, opts = {}) => {
  const qs = new URLSearchParams({ product_id, ...opts }).toString();
  return api.get(`/stock-additions?${qs}`).then(r => r.data);
};
export const deleteStockAddition = (id) =>
  api.delete(`/stock-additions/${id}`).then(r => r.data);

// Stock Activity (unified ledger)
export const getStockActivity = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return api.get(`/reports/stock-activity${qs ? `?${qs}` : ''}`).then(r => r.data);
};

// Settings — Database Export / Import
export const exportDatabase = () =>
  api.get('/settings/export', { responseType: 'blob' }).then(r => r.data);

export const importDatabase = (arrayBuffer) =>
  api.post('/settings/import', arrayBuffer, {
    headers: { 'Content-Type': 'application/octet-stream' },
  }).then(r => r.data);

export const resetAllData = () =>
  api.post('/settings/reset').then(r => r.data);

export default api;
