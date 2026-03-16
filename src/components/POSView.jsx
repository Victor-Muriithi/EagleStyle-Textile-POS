import React, { useState, useEffect, useRef } from 'react';
import {
  Plus, User, X, ChevronDown, Trash2, Receipt,
  CheckCircle, CreditCard, Banknote, Smartphone, Clock, Search, Edit2,
} from 'lucide-react';
import ReceiptModal from './ReceiptModal';
import { getProducts, getCustomers, createTransaction } from '../utils/api';
import { formatCurrency } from '../utils/formatter';

function getSettingsTaxRate() {
  try {
    const stored = localStorage.getItem('pos_settings');
    const settings = stored ? JSON.parse(stored) : {};
    return parseFloat(settings.taxRate || '16') / 100;
  } catch {
    return 0.16;
  }
}

const PAYMENT_METHODS = [
  { id: 'Cash', label: 'Cash', icon: Banknote },
  { id: 'Card', label: 'Card', icon: CreditCard },
  { id: 'Digital', label: 'Digital', icon: Smartphone },
];

export default function POSView({ currentUser }) {
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Sale modal
  const [showSaleModal, setShowSaleModal] = useState(false);
  const [customerInput, setCustomerInput] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [cart, setCart] = useState([]);
  const [notes, setNotes] = useState('');
  const [vatEnabled, setVatEnabled] = useState(true);
  const customerRef = useRef(null);

  // Inline add-item row
  const [showAddRow, setShowAddRow] = useState(false);
  const [addSearch, setAddSearch] = useState('');
  const [addProduct, setAddProduct] = useState(null);
  const [addQty, setAddQty] = useState('');
  const [addDropdownOpen, setAddDropdownOpen] = useState(false);
  const addDropdownRef = useRef(null);

  // Inline edit row
  const [editingId, setEditingId] = useState(null);
  const [editQty, setEditQty] = useState('');

  // Payment modal
  const [showPayment, setShowPayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('paid');
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  // Receipt
  const [showReceipt, setShowReceipt] = useState(false);
  const [completedTransaction, setCompletedTransaction] = useState(null);

  const taxRate = getSettingsTaxRate();
  const taxPct = Math.round(taxRate * 100);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax = vatEnabled ? Math.round(subtotal * taxRate * 100) / 100 : 0;
  const total = Math.round((subtotal + tax) * 100) / 100;

  useEffect(() => {
    loadProducts();
    getCustomers().then(setCustomers).catch(() => {});
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (customerRef.current && !customerRef.current.contains(e.target)) {
        setCustomerDropdownOpen(false);
      }
      if (addDropdownRef.current && !addDropdownRef.current.contains(e.target)) {
        setAddDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const loadProducts = async () => {
    try {
      const data = await getProducts();
      setProducts(data);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setLoading(false);
    }
  };

  const openSaleModal = () => {
    setCart([]);
    setCustomerInput('');
    setCustomerName('');
    setNotes('');
    setVatEnabled(true);
    setShowAddRow(false);
    setAddSearch('');
    setAddProduct(null);
    setAddQty('');
    setEditingId(null);
    setShowSaleModal(true);
  };

  const closeSaleModal = () => {
    if (cart.length > 0 && !window.confirm('Discard this sale?')) return;
    setShowSaleModal(false);
  };

  // Filtered products for add-item dropdown
  const filteredProducts = products.filter((p) => {
    if (!addSearch.trim()) return true;
    const q = addSearch.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku?.toLowerCase().includes(q) ||
      p.color?.toLowerCase().includes(q) ||
      p.category?.toLowerCase().includes(q)
    );
  });

  const handleAddItem = () => {
    if (!addProduct || !addQty || Number(addQty) <= 0) return;
    const qty = Number(addQty);
    setCart((prev) => {
      const existing = prev.find((i) => i.id === addProduct.id);
      if (existing) {
        return prev.map((i) =>
          i.id === addProduct.id
            ? { ...i, quantity: Math.min(i.quantity + qty, addProduct.stock_quantity) }
            : i
        );
      }
      return [...prev, { ...addProduct, quantity: Math.min(qty, addProduct.stock_quantity) }];
    });
    setAddSearch('');
    setAddProduct(null);
    setAddQty('');
    setShowAddRow(false);
  };

  const removeItem = (id) => setCart((prev) => prev.filter((i) => i.id !== id));

  const saveEdit = (id) => {
    const qty = Number(editQty);
    if (qty <= 0) removeItem(id);
    else setCart((prev) => prev.map((i) => i.id === id ? { ...i, quantity: qty } : i));
    setEditingId(null);
  };

  const handleConfirmPayment = async () => {
    if (cart.length === 0) return;
    setPaymentProcessing(true);
    setPaymentError('');
    try {
      const result = await createTransaction({
        items: cart.map((item) => ({
          product_id: item.id,
          quantity: item.quantity,
          unit_price: item.price,
        })),
        payment_method: paymentMethod,
        payment_reference: paymentReference.trim() || null,
        status: paymentStatus === 'paid' ? 'completed' : 'pending',
        customer_name: customerName || null,
        performed_by: currentUser?.username || 'cashier',
        subtotal,
        tax_amount: tax,
        total,
      });
      setCompletedTransaction(result);
      setShowPayment(false);
      setShowSaleModal(false);
      setShowReceipt(true);
    } catch (err) {
      setPaymentError(err.response?.data?.error || 'Failed to process sale');
    } finally {
      setPaymentProcessing(false);
    }
  };

  const handleSaleComplete = () => {
    setCart([]);
    setShowReceipt(false);
    setCompletedTransaction(null);
    setCustomerName('');
    loadProducts();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center h-full bg-neutral-50">
      {/* Empty state / New Sale trigger */}
      <div className="flex flex-col items-center gap-4">
        <div className="w-20 h-20 rounded-2xl bg-white border border-neutral-200 shadow-sm flex items-center justify-center">
          <Receipt className="w-9 h-9 text-neutral-300" />
        </div>
        <div className="text-center">
          <h2 className="font-heading font-bold text-lg text-neutral-700">Point of Sale</h2>
          <p className="text-sm text-neutral-400 mt-1">Click below to start a new sale</p>
        </div>
        <button
          onClick={openSaleModal}
          className="flex items-center gap-2 px-6 py-3 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 shadow-md transition-all text-sm"
        >
          <Plus className="w-4 h-4" />
          New Sale
        </button>
      </div>

      {/* ── New Sale Modal ── */}
      {showSaleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">

            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-100">
              <h2 className="font-heading font-bold text-xl text-neutral-900">New Sale</h2>
              <button
                onClick={closeSaleModal}
                className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

              {/* Customer */}
              <div>
                <label className="text-sm font-semibold text-neutral-700 mb-1.5 block">
                  Customer <span className="font-normal text-neutral-400 text-xs">(optional)</span>
                </label>
                <div className="relative" ref={customerRef}>
                  <input
                    type="text"
                    value={customerInput}
                    onChange={(e) => {
                      setCustomerInput(e.target.value);
                      setCustomerName(e.target.value);
                      setCustomerDropdownOpen(true);
                    }}
                    onFocus={() => setCustomerDropdownOpen(true)}
                    placeholder="Select a customer..."
                    autoComplete="off"
                    className="w-full px-4 py-2.5 pr-10 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 transition-all"
                  />
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none" />
                  {customerDropdownOpen && (() => {
                    const q = customerInput.trim().toLowerCase();
                    const filtered = customers.filter(c =>
                      !q || c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q))
                    );
                    if (!filtered.length) return null;
                    return (
                      <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-neutral-200 rounded-xl shadow-lg max-h-40 overflow-y-auto">
                        {filtered.map(c => (
                          <li key={c.id}>
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setCustomerInput(c.name);
                                setCustomerName(c.name);
                                setCustomerDropdownOpen(false);
                              }}
                              className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-primary-50 text-sm transition-colors"
                            >
                              <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                                <User className="w-3.5 h-3.5 text-primary-600" />
                              </div>
                              <div>
                                <p className="font-medium text-neutral-800">{c.name}</p>
                                {c.phone && <p className="text-xs text-neutral-400">{c.phone}</p>}
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    );
                  })()}
                </div>
              </div>

              {/* Items */}
              <div>
                <label className="text-sm font-semibold text-neutral-700 mb-1.5 block">Items *</label>
                <div className="border border-dashed border-neutral-300 rounded-xl overflow-hidden">

                  {/* Add Item button */}
                  <button
                    onClick={() => {
                      setShowAddRow(true);
                      setAddSearch('');
                      setAddProduct(null);
                      setAddQty('');
                    }}
                    className="w-full flex items-center gap-2 px-4 py-3 text-sm font-semibold text-primary-600 hover:bg-primary-50 transition-colors border-b border-dashed border-neutral-200"
                  >
                    <Plus className="w-4 h-4" />
                    Add Item
                  </button>

                  {/* Inline add row */}
                  {showAddRow && (
                    <div className="px-4 py-3 bg-primary-50/50 border-b border-dashed border-neutral-200 space-y-2">
                      <div className="relative" ref={addDropdownRef}>
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-400 pointer-events-none" />
                        <input
                          type="text"
                          value={addSearch}
                          onChange={(e) => {
                            setAddSearch(e.target.value);
                            setAddDropdownOpen(true);
                            setAddProduct(null);
                          }}
                          onFocus={() => setAddDropdownOpen(true)}
                          placeholder="Search product by name, color, category..."
                          autoFocus
                          autoComplete="off"
                          className="w-full pl-8 pr-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                        />
                        {addDropdownOpen && filteredProducts.length > 0 && !addProduct && (
                          <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-neutral-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                            {filteredProducts.slice(0, 15).map(p => (
                              <li key={p.id}>
                                <button
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    setAddProduct(p);
                                    setAddSearch(p.name + (p.color ? ` – ${p.color}` : ''));
                                    setAddDropdownOpen(false);
                                    setAddQty('1');
                                  }}
                                  className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-primary-50 transition-colors"
                                >
                                  <div>
                                    <p className="text-sm font-medium text-neutral-800">{p.name}</p>
                                    <p className="text-xs text-neutral-400">{p.category}{p.color ? ` · ${p.color}` : ''}</p>
                                  </div>
                                  <div className="text-right flex-shrink-0 ml-3">
                                    <p className="text-sm font-semibold text-primary-600">{formatCurrency(p.price)}</p>
                                    <p className={`text-xs ${p.stock_quantity <= 0 ? 'text-danger-500' : 'text-neutral-400'}`}>
                                      {p.stock_quantity} {p.unit || 'pcs'}
                                    </p>
                                  </div>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="number"
                            min="0.01"
                            step={addProduct?.unit === 'm' ? '0.1' : '1'}
                            value={addQty}
                            onChange={(e) => setAddQty(e.target.value)}
                            placeholder={addProduct ? `Qty (${addProduct.unit || 'pcs'})` : 'Qty'}
                            disabled={!addProduct}
                            onKeyDown={(e) => { if (e.key === 'Enter') handleAddItem(); }}
                            className="w-28 px-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 disabled:bg-neutral-50 disabled:text-neutral-400"
                          />
                          {addProduct && (
                            <span className="text-xs text-neutral-400">{addProduct.unit || 'pcs'} · max {addProduct.stock_quantity}</span>
                          )}
                        </div>
                        <button
                          onClick={() => { setShowAddRow(false); setAddSearch(''); setAddProduct(null); setAddQty(''); }}
                          className="px-3 py-2 text-xs font-medium text-neutral-500 hover:bg-neutral-100 rounded-lg transition-all"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleAddItem}
                          disabled={!addProduct || !addQty || Number(addQty) <= 0}
                          className="px-4 py-2 text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Cart items */}
                  {cart.length === 0 && !showAddRow ? (
                    <div className="px-4 py-6 text-center text-neutral-400 text-sm">
                      No items added yet
                    </div>
                  ) : (
                    cart.map((item, idx) => (
                      <div key={item.id} className="flex items-center gap-3 px-4 py-3 border-b border-neutral-100 last:border-b-0">
                        {/* Number badge */}
                        <div className="w-6 h-6 rounded-full bg-primary-100 text-primary-700 text-xs font-bold flex items-center justify-center flex-shrink-0">
                          {idx + 1}
                        </div>

                        {/* Item details */}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-neutral-800">{item.name}</p>
                          {editingId === item.id ? (
                            <div className="flex items-center gap-2 mt-1">
                              <input
                                type="number"
                                min="0.01"
                                step={item.unit === 'm' ? '0.1' : '1'}
                                value={editQty}
                                onChange={(e) => setEditQty(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(item.id); if (e.key === 'Escape') setEditingId(null); }}
                                autoFocus
                                className="w-20 px-2 py-0.5 border border-primary-400 rounded text-xs focus:outline-none focus:ring-1 focus:ring-primary-600"
                              />
                              <span className="text-xs text-neutral-400">{item.unit || 'pcs'}</span>
                              <button onClick={() => saveEdit(item.id)} className="text-xs text-primary-600 font-semibold">Save</button>
                              <button onClick={() => setEditingId(null)} className="text-xs text-neutral-400">Cancel</button>
                            </div>
                          ) : (
                            <p className="text-xs text-neutral-400 mt-0.5">
                              {[item.color, item.unit || 'pcs', `Qty ${item.quantity} × ${formatCurrency(item.price)}`]
                                .filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>

                        {/* Price */}
                        <span className="text-sm font-semibold text-neutral-800 flex-shrink-0">
                          {formatCurrency(item.price * item.quantity)}
                        </span>

                        {/* Actions */}
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            onClick={() => { setEditingId(item.id); setEditQty(String(item.quantity)); }}
                            className="p-1.5 rounded-lg text-neutral-300 hover:text-primary-600 hover:bg-primary-50 transition-all"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => removeItem(item.id)}
                            className="p-1.5 rounded-lg text-neutral-300 hover:text-danger-500 hover:bg-danger-500/10 transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}

                  {/* Total row */}
                  {cart.length > 0 && (
                    <div className="flex items-center justify-between px-4 py-3 bg-primary-50 border-t border-primary-100">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-primary-600 uppercase tracking-wide">Total</span>
                        <button
                          onClick={() => setVatEnabled(v => !v)}
                          className={`relative inline-flex h-4 w-8 items-center rounded-full transition-colors ${vatEnabled ? 'bg-primary-500' : 'bg-neutral-300'}`}
                          title={`VAT ${vatEnabled ? 'ON' : 'OFF'} (${taxPct}%)`}
                        >
                          <span className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${vatEnabled ? 'translate-x-4' : 'translate-x-0.5'}`} />
                        </button>
                        {vatEnabled && (
                          <span className="text-xs text-neutral-400">incl. VAT {taxPct}%</span>
                        )}
                      </div>
                      <span className="text-base font-bold text-primary-600">{formatCurrency(total)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="text-sm font-semibold text-neutral-700 mb-1.5 block">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional notes..."
                  className="w-full px-4 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 transition-all"
                />
              </div>
            </div>

            {/* Modal footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-neutral-100">
              <button
                onClick={closeSaleModal}
                className="px-5 py-2.5 text-sm font-medium text-neutral-600 hover:text-neutral-800 transition-colors"
              >
                Cancel
              </button>
              <button
                disabled={cart.length === 0}
                onClick={() => {
                  setPaymentMethod('Cash');
                  setPaymentReference('');
                  setPaymentStatus('paid');
                  setPaymentError('');
                  setShowPayment(true);
                }}
                className="px-6 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-xl hover:bg-primary-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-btn-primary"
              >
                Create Sale
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Payment Modal ── */}
      {showPayment && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
              <div>
                <h2 className="font-heading font-bold text-lg text-neutral-800">Confirm Payment</h2>
                <p className="text-sm text-neutral-500 mt-0.5">
                  Total: <span className="font-bold text-secondary-500">{formatCurrency(total)}</span>
                </p>
              </div>
              <button onClick={() => setShowPayment(false)} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 transition-all">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">
              {/* Payment method */}
              <div>
                <label className="text-xs font-semibold text-neutral-600 mb-2 block">Payment Method</label>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_METHODS.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      onClick={() => setPaymentMethod(id)}
                      className={`flex flex-col items-center gap-1 py-2.5 rounded-xl border-2 text-xs font-medium transition-all ${
                        paymentMethod === id
                          ? 'border-primary-600 bg-primary-50 text-primary-700'
                          : 'border-neutral-200 text-neutral-500 hover:border-neutral-300'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Reference number */}
              <div>
                <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">
                  Reference # <span className="font-normal text-neutral-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder={paymentMethod === 'Cash' ? 'Not required for cash' : 'M-Pesa code / Card ref...'}
                  className="w-full px-4 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 transition-all"
                />
              </div>

              {/* Paid / Pending */}
              <div>
                <label className="text-xs font-semibold text-neutral-600 mb-2 block">Payment Status</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setPaymentStatus('paid')}
                    className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border-2 text-xs font-semibold transition-all ${
                      paymentStatus === 'paid'
                        ? 'border-secondary-500 bg-secondary-50 text-secondary-700'
                        : 'border-neutral-200 text-neutral-500 hover:border-neutral-300'
                    }`}
                  >
                    <CheckCircle className="w-4 h-4" /> Paid
                  </button>
                  <button
                    onClick={() => setPaymentStatus('pending')}
                    className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border-2 text-xs font-semibold transition-all ${
                      paymentStatus === 'pending'
                        ? 'border-amber-400 bg-amber-50 text-amber-700'
                        : 'border-neutral-200 text-neutral-500 hover:border-neutral-300'
                    }`}
                  >
                    <Clock className="w-4 h-4" /> Pending
                  </button>
                </div>
              </div>

              {paymentError && (
                <div className="p-3 bg-danger-500/10 text-danger-500 text-sm rounded-lg">{paymentError}</div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setShowPayment(false)}
                  className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all"
                >
                  Back
                </button>
                <button
                  onClick={handleConfirmPayment}
                  disabled={paymentProcessing}
                  className={`flex-1 py-2.5 text-white font-semibold rounded-xl disabled:opacity-60 transition-all ${
                    paymentStatus === 'pending'
                      ? 'bg-amber-500 hover:bg-amber-600'
                      : 'bg-secondary-500 hover:bg-secondary-600'
                  }`}
                >
                  {paymentProcessing ? 'Processing...' : paymentStatus === 'pending' ? 'Save as Pending' : 'Confirm Paid'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Receipt Modal ── */}
      {showReceipt && completedTransaction && (
        <ReceiptModal
          transaction={completedTransaction}
          totals={{ vatEnabled, taxRate, subtotal, tax, total }}
          customerName={customerName}
          onClose={() => setShowReceipt(false)}
          onComplete={handleSaleComplete}
        />
      )}
    </div>
  );
}
