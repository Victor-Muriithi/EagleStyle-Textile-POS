import React, { useState, useEffect } from 'react';
import {
  Search, Plus, Edit2, Trash2, X, Check, AlertTriangle,
  Package, RefreshCw, ArrowUpCircle, ArrowDownCircle, History,
  ChevronRight, TrendingUp, TrendingDown,
} from 'lucide-react';
import {
  getProducts, createProduct, updateProduct, deleteProduct,
  getStockMovements, createStockMovement,
} from '../utils/api';
import { formatCurrency } from '../utils/formatter';

const CATEGORIES = [
  'Sewing Thread', 'Embroidery Thread', 'Derrick Material',
  'Fleece Jacket Zips', 'Elastic', 'Elastic Cord', 'Twill Tape',
  'Cord Lock', 'Other',
];

const LOW_STOCK_THRESHOLD = 10;

const emptyForm = {
  name: '', sku: '', category: 'Sewing Thread', subcategory: 'Thread',
  color: '', price: '', stock_quantity: '',
};

const MOVEMENT_LABELS = {
  sale: { label: 'Sale', color: 'text-danger-500', bg: 'bg-danger-500/10', Icon: TrendingDown },
  adjustment_add: { label: 'Stock In', color: 'text-secondary-500', bg: 'bg-secondary-500/10', Icon: TrendingUp },
  adjustment_remove: { label: 'Stock Out', color: 'text-warning-500', bg: 'bg-warning-500/10', Icon: TrendingDown },
  correction: { label: 'Correction', color: 'text-primary-600', bg: 'bg-primary-600/10', Icon: Edit2 },
  initial: { label: 'Initial', color: 'text-neutral-500', bg: 'bg-neutral-100', Icon: Package },
};

function movementMeta(type) {
  return MOVEMENT_LABELS[type] || { label: type, color: 'text-neutral-500', bg: 'bg-neutral-100', Icon: Package };
}

export default function InventoryView({ currentUser }) {
  const [products, setProducts] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Edit/add product modal
  const [showModal, setShowModal] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [error, setError] = useState('');

  // Stock Ledger
  const [ledgerProduct, setLedgerProduct] = useState(null);
  const [movements, setMovements] = useState([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Adjust Stock modal
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [adjustProduct, setAdjustProduct] = useState(null);
  const [adjustType, setAdjustType] = useState('adjustment_add');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustSaving, setAdjustSaving] = useState(false);
  const [adjustError, setAdjustError] = useState('');

  useEffect(() => { loadProducts(); }, []);
  useEffect(() => { applyFilters(); }, [products, search, categoryFilter]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const data = await getProducts();
      setProducts(data);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let list = [...products];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku?.toLowerCase().includes(q) ||
          p.color?.toLowerCase().includes(q) ||
          p.category?.toLowerCase().includes(q)
      );
    }
    if (categoryFilter !== 'All') {
      list = list.filter((p) => p.category === categoryFilter);
    }
    setFiltered(list);
  };

  const openAdd = () => {
    setEditProduct(null);
    setForm(emptyForm);
    setError('');
    setShowModal(true);
  };

  const openEdit = (product) => {
    setEditProduct(product);
    setForm({
      name: product.name,
      sku: product.sku || '',
      category: product.category || 'Sewing Thread',
      subcategory: product.subcategory || 'Thread',
      color: product.color || '',
      price: product.price,
      stock_quantity: product.stock_quantity,
    });
    setError('');
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || form.price === '') {
      setError('Name and price are required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        stock_quantity: Number(form.stock_quantity) || 0,
      };
      if (editProduct) {
        const updated = await updateProduct(editProduct.id, payload);
        setProducts((prev) => prev.map((p) => (p.id === editProduct.id ? updated : p)));
      } else {
        const created = await createProduct(payload);
        setProducts((prev) => [...prev, created]);
      }
      setShowModal(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteProduct(id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      setDeleteConfirm(null);
      if (ledgerProduct?.id === id) setLedgerProduct(null);
    } catch (err) {
      console.error('Failed to delete:', err);
    }
  };

  // Stock Ledger
  const openLedger = async (product) => {
    setLedgerProduct(product);
    setLedgerLoading(true);
    try {
      const data = await getStockMovements(product.id, 100);
      setMovements(data);
    } catch (err) {
      console.error('Failed to load movements:', err);
      setMovements([]);
    } finally {
      setLedgerLoading(false);
    }
  };

  const closeLedger = () => {
    setLedgerProduct(null);
    setMovements([]);
  };

  // Adjust Stock
  const openAdjust = (product) => {
    setAdjustProduct(product);
    setAdjustType('adjustment_add');
    setAdjustQty('');
    setAdjustReason('');
    setAdjustError('');
    setShowAdjustModal(true);
  };

  const handleAdjust = async () => {
    if (!adjustQty || Number(adjustQty) <= 0) {
      setAdjustError('Enter a valid quantity (greater than 0)');
      return;
    }
    setAdjustSaving(true);
    setAdjustError('');
    try {
      const qty = Number(adjustQty);
      const change = adjustType === 'adjustment_remove' ? -qty : qty;
      const result = await createStockMovement({
        product_id: adjustProduct.id,
        movement_type: adjustType,
        quantity_change: change,
        reason: adjustReason.trim() || null,
        performed_by: currentUser?.username || 'admin',
      });
      // Update product in local state
      setProducts((prev) =>
        prev.map((p) => p.id === adjustProduct.id ? { ...p, stock_quantity: result.quantity_after } : p)
      );
      setShowAdjustModal(false);
      // Refresh ledger if open for this product
      if (ledgerProduct?.id === adjustProduct.id) {
        const data = await getStockMovements(adjustProduct.id, 100);
        setMovements(data);
      }
    } catch (err) {
      setAdjustError(err.response?.data?.error || 'Failed to adjust stock');
    } finally {
      setAdjustSaving(false);
    }
  };

  const lowStockCount = products.filter((p) => p.stock_quantity > 0 && p.stock_quantity <= LOW_STOCK_THRESHOLD).length;
  const outOfStockCount = products.filter((p) => p.stock_quantity <= 0).length;
  const totalValue = products.reduce((sum, p) => sum + p.price * p.stock_quantity, 0);
  const uniqueCategories = ['All', ...new Set(products.map((p) => p.category).filter(Boolean))];

  return (
    <div className="h-full flex overflow-hidden">
      {/* Main inventory panel */}
      <div className={`flex flex-col overflow-hidden transition-all ${ledgerProduct ? 'flex-1' : 'w-full'}`}>
        {/* Stats strip */}
        <div className="flex-shrink-0 grid grid-cols-4 gap-3 px-6 py-4 bg-white border-b border-neutral-200">
          <StatCard label="Total Products" value={products.length} color="text-primary-600" />
          <StatCard label="Inventory Value" value={formatCurrency(totalValue)} color="text-secondary-500" />
          <StatCard label="Low Stock" value={lowStockCount} color="text-warning-500" warn={lowStockCount > 0} />
          <StatCard label="Out of Stock" value={outOfStockCount} color="text-danger-500" warn={outOfStockCount > 0} />
        </div>

        {/* Toolbar */}
        <div className="flex-shrink-0 px-6 py-3 bg-white border-b border-neutral-100 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input
              type="text"
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
            />
          </div>

          <div className="flex gap-1 flex-wrap">
            {uniqueCategories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  categoryFilter === cat
                    ? 'bg-primary-600 text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex gap-2 ml-auto">
            <button
              onClick={loadProducts}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 bg-neutral-100 hover:bg-neutral-200 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button
              onClick={openAdd}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-primary-600 text-white hover:bg-primary-700 transition-all shadow-btn-primary"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Product
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-neutral-400">
              <Package className="w-12 h-12 mb-3 opacity-30" />
              <p className="font-medium">No products found</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200 sticky top-0 z-10">
                <tr>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Product</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">SKU</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Category</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Color</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Price</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Stock</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Status</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((p) => {
                  const isOut = p.stock_quantity <= 0;
                  const isLow = !isOut && p.stock_quantity <= LOW_STOCK_THRESHOLD;
                  const isSelected = ledgerProduct?.id === p.id;
                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors ${isSelected ? 'bg-primary-50' : 'bg-white hover:bg-neutral-50'}`}
                    >
                      <td className="px-6 py-3 font-medium text-neutral-800">{p.name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-neutral-500">{p.sku || '—'}</td>
                      <td className="px-4 py-3 text-neutral-500">{p.category}</td>
                      <td className="px-4 py-3 text-neutral-500">{p.color || '—'}</td>
                      <td className="px-4 py-3 text-right font-medium text-neutral-700">{formatCurrency(p.price)}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-semibold ${isOut ? 'text-danger-500' : isLow ? 'text-warning-500' : 'text-neutral-700'}`}>
                          {p.stock_quantity}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isOut ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-danger-500/10 text-danger-500">
                            <AlertTriangle className="w-3 h-3" /> Out
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-warning-500/10 text-warning-500">
                            <AlertTriangle className="w-3 h-3" /> Low
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-secondary-500/10 text-secondary-500">
                            <Check className="w-3 h-3" /> OK
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          {/* Stock Ledger */}
                          <button
                            onClick={() => isSelected ? closeLedger() : openLedger(p)}
                            className={`p-1.5 rounded-lg transition-all ${
                              isSelected
                                ? 'text-primary-600 bg-primary-100'
                                : 'text-neutral-400 hover:text-primary-600 hover:bg-primary-50'
                            }`}
                            title="Stock Ledger"
                          >
                            <History className="w-4 h-4" />
                          </button>
                          {/* Adjust Stock */}
                          <button
                            onClick={() => openAdjust(p)}
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-secondary-500 hover:bg-secondary-500/10 transition-all"
                            title="Adjust Stock"
                          >
                            <ArrowUpCircle className="w-4 h-4" />
                          </button>
                          {/* Edit details */}
                          <button
                            onClick={() => openEdit(p)}
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-primary-600 hover:bg-primary-50 transition-all"
                            title="Edit Details"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {/* Delete */}
                          <button
                            onClick={() => setDeleteConfirm(p)}
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-danger-500 hover:bg-danger-500/10 transition-all"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Stock Ledger Side Panel */}
      {ledgerProduct && (
        <div className="w-80 bg-white border-l border-neutral-200 flex flex-col flex-shrink-0">
          {/* Ledger header */}
          <div className="flex-shrink-0 px-4 py-4 border-b border-neutral-200 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-neutral-500 mb-0.5">Stock Ledger</p>
              <p className="text-sm font-bold text-neutral-800 truncate">{ledgerProduct.name}</p>
              <p className="text-xs text-neutral-400">
                Current stock: <span className="font-semibold text-neutral-600">{
                  products.find(p => p.id === ledgerProduct.id)?.stock_quantity ?? ledgerProduct.stock_quantity
                }</span>
              </p>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                onClick={() => openAdjust(ledgerProduct)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-secondary-500 hover:bg-secondary-50 transition-all"
                title="Adjust Stock"
              >
                <ArrowUpCircle className="w-4 h-4" />
              </button>
              <button
                onClick={closeLedger}
                className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Movement list */}
          <div className="flex-1 overflow-y-auto">
            {ledgerLoading ? (
              <div className="flex items-center justify-center h-24">
                <div className="animate-spin w-6 h-6 border-2 border-primary-600 border-t-transparent rounded-full" />
              </div>
            ) : movements.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-32 text-neutral-400">
                <History className="w-8 h-8 mb-2 opacity-30" />
                <p className="text-xs">No stock movements yet</p>
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {movements.map((m) => {
                  const meta = movementMeta(m.movement_type);
                  const Icon = meta.Icon;
                  const isPositive = Number(m.quantity_change) > 0;
                  return (
                    <div key={m.id} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`p-1.5 rounded-lg flex-shrink-0 ${meta.bg}`}>
                            <Icon className={`w-3.5 h-3.5 ${meta.color}`} />
                          </div>
                          <div className="min-w-0">
                            <p className={`text-xs font-semibold ${meta.color}`}>{meta.label}</p>
                            {m.reason && (
                              <p className="text-xs text-neutral-500 truncate">{m.reason}</p>
                            )}
                            {m.reference && (
                              <p className="text-xs text-neutral-400 font-mono truncate">{m.reference}</p>
                            )}
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className={`text-sm font-bold ${isPositive ? 'text-secondary-500' : 'text-danger-500'}`}>
                            {isPositive ? '+' : ''}{Number(m.quantity_change)}
                          </p>
                          <p className="text-xs text-neutral-400">
                            {Number(m.quantity_before)} → {Number(m.quantity_after)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-1.5 pl-8">
                        <span className="text-[10px] text-neutral-400">
                          {m.performed_by || 'system'}
                        </span>
                        <span className="text-[10px] text-neutral-400">
                          {new Date(m.created_at).toLocaleString('en-IN', {
                            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add/Edit Product Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
              <h2 className="font-heading font-bold text-lg text-neutral-800">
                {editProduct ? 'Edit Product Details' : 'Add Product'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <FormField label="Product Name *">
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-field"
                  placeholder="e.g. Sewing Thread - White"
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="SKU">
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="input-field"
                    placeholder="ST-WHT-001"
                  />
                </FormField>
                <FormField label="Color">
                  <input
                    type="text"
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    className="input-field"
                    placeholder="White"
                  />
                </FormField>
              </div>
              <FormField label="Category">
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="input-field"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </FormField>
              <FormField label="Price (₹) *">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="input-field"
                  placeholder="0.00"
                />
              </FormField>

              {/* Only show stock field for new products; existing ones use Adjust Stock */}
              {!editProduct && (
                <FormField label="Initial Stock Quantity">
                  <input
                    type="number"
                    min="0"
                    value={form.stock_quantity}
                    onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })}
                    className="input-field"
                    placeholder="0"
                  />
                </FormField>
              )}

              {editProduct && (
                <div className="flex items-center gap-2 p-3 bg-neutral-50 rounded-xl border border-neutral-200 text-sm text-neutral-500">
                  <ArrowUpCircle className="w-4 h-4 text-secondary-500 flex-shrink-0" />
                  <span>To change stock quantity, use the <strong className="text-neutral-700">Adjust Stock</strong> button from the table.</span>
                </div>
              )}

              {error && (
                <div className="p-3 bg-danger-500/10 text-danger-500 text-sm rounded-lg">{error}</div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex-1 py-2.5 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 disabled:opacity-60 transition-all shadow-btn-primary"
                >
                  {saving ? 'Saving...' : editProduct ? 'Save Changes' : 'Add Product'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {showAdjustModal && adjustProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
              <div>
                <h2 className="font-heading font-bold text-lg text-neutral-800">Adjust Stock</h2>
                <p className="text-sm text-neutral-500 mt-0.5 truncate max-w-[220px]">{adjustProduct.name}</p>
              </div>
              <button
                onClick={() => setShowAdjustModal(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4">
              {/* Current stock */}
              <div className="flex items-center justify-between p-3 bg-neutral-50 rounded-xl border border-neutral-200">
                <span className="text-sm text-neutral-500">Current Stock</span>
                <span className="text-lg font-bold text-neutral-800">
                  {products.find(p => p.id === adjustProduct.id)?.stock_quantity ?? adjustProduct.stock_quantity}
                </span>
              </div>

              {/* Type selection */}
              <div>
                <label className="text-xs font-semibold text-neutral-600 mb-2 block">Movement Type</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'adjustment_add', label: 'Stock In', icon: ArrowUpCircle, color: 'secondary' },
                    { id: 'adjustment_remove', label: 'Stock Out', icon: ArrowDownCircle, color: 'warning' },
                    { id: 'correction', label: 'Correction', icon: Edit2, color: 'primary' },
                  ].map(({ id, label, icon: Icon, color }) => (
                    <button
                      key={id}
                      onClick={() => setAdjustType(id)}
                      className={`flex flex-col items-center gap-1 py-2.5 rounded-xl border-2 text-xs font-medium transition-all ${
                        adjustType === id
                          ? `border-${color}-500 bg-${color}-50 text-${color}-700`
                          : 'border-neutral-200 text-neutral-500 hover:border-neutral-300'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <FormField label="Quantity *">
                <input
                  type="number"
                  min="1"
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="input-field"
                  placeholder="Enter quantity"
                  autoFocus
                />
              </FormField>

              <FormField label={`Reason ${adjustType === 'correction' ? '*' : '(optional)'}`}>
                <input
                  type="text"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="input-field"
                  placeholder={
                    adjustType === 'adjustment_add' ? 'e.g. Restock from supplier'
                    : adjustType === 'adjustment_remove' ? 'e.g. Damaged goods'
                    : 'e.g. Physical count correction'
                  }
                />
              </FormField>

              {adjustError && (
                <div className="p-3 bg-danger-500/10 text-danger-500 text-sm rounded-lg">{adjustError}</div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setShowAdjustModal(false)}
                  className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAdjust}
                  disabled={adjustSaving}
                  className={`flex-1 py-2.5 text-white font-semibold rounded-xl disabled:opacity-60 transition-all ${
                    adjustType === 'adjustment_remove'
                      ? 'bg-warning-500 hover:bg-warning-600'
                      : 'bg-secondary-500 hover:bg-secondary-600'
                  }`}
                >
                  {adjustSaving ? 'Saving...' : 'Confirm Adjustment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-danger-500/10 flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-danger-500" />
              </div>
              <div>
                <h3 className="font-heading font-bold text-neutral-800">Delete Product</h3>
                <p className="text-sm text-neutral-500 mt-0.5">This action cannot be undone.</p>
              </div>
            </div>
            <p className="text-sm text-neutral-600 mb-5">
              Are you sure you want to delete <span className="font-semibold">{deleteConfirm.name}</span>?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm.id)}
                className="flex-1 py-2.5 bg-danger-500 text-white font-semibold rounded-xl hover:bg-danger-600 transition-all"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, color, warn }) {
  return (
    <div className={`bg-neutral-50 rounded-xl p-3 border ${warn ? 'border-orange-200' : 'border-neutral-200'}`}>
      <p className="text-xs text-neutral-500 mb-1">{label}</p>
      <p className={`text-lg font-bold font-heading ${color}`}>{value}</p>
    </div>
  );
}

function FormField({ label, children }) {
  return (
    <div>
      <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">{label}</label>
      {children}
    </div>
  );
}
