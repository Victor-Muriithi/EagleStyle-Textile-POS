import React, { useState, useEffect, useMemo } from 'react';
import {
  Users, Plus, Search, Pencil, Trash2, X, ChevronDown, ChevronUp,
  Phone, Mail, StickyNote, ShoppingBag, TrendingUp, User,
} from 'lucide-react';
import { formatCurrency, formatDate } from '../utils/formatter';

const API = '/api/customers';

async function fetchCustomers() {
  const res = await fetch(API);
  if (!res.ok) throw new Error('Failed to load customers');
  return res.json();
}

async function fetchCustomerTransactions(id) {
  const res = await fetch(`${API}/${id}/transactions`);
  if (!res.ok) throw new Error('Failed to load transactions');
  return res.json();
}

export default function CustomersView() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [expandedTxns, setExpandedTxns] = useState([]);
  const [txnLoading, setTxnLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchCustomers();
      setCustomers(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return customers;
    const q = searchQuery.toLowerCase();
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q))
    );
  }, [customers, searchQuery]);

  const handleExpand = async (id) => {
    if (expandedId === id) {
      setExpandedId(null);
      setExpandedTxns([]);
      return;
    }
    setExpandedId(id);
    setTxnLoading(true);
    try {
      const txns = await fetchCustomerTransactions(id);
      setExpandedTxns(txns);
    } catch {
      setExpandedTxns([]);
    } finally {
      setTxnLoading(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await fetch(`${API}/${id}`, { method: 'DELETE' });
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      if (expandedId === id) setExpandedId(null);
    } catch (err) {
      alert('Delete failed: ' + err.message);
    }
    setDeleteConfirm(null);
  };

  const handleSave = (savedCustomer) => {
    setCustomers((prev) => {
      const idx = prev.findIndex((c) => c.id === savedCustomer.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...prev[idx], ...savedCustomer };
        return updated;
      }
      return [savedCustomer, ...prev];
    });
    setShowModal(false);
    setEditingCustomer(null);
  };

  const openAdd = () => {
    setEditingCustomer(null);
    setShowModal(true);
  };

  const openEdit = (customer) => {
    setEditingCustomer(customer);
    setShowModal(true);
  };

  const totalCustomers = customers.length;
  const totalRevenue = customers.reduce((s, c) => s + Number(c.total_spent), 0);

  return (
    <div className="h-full flex flex-col overflow-hidden page-enter">
      {/* Page header */}
      <div className="flex-shrink-0 px-6 py-4 bg-white border-b border-neutral-200 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex gap-4">
            <div className="text-center">
              <p className="text-xl font-bold text-neutral-800">{totalCustomers}</p>
              <p className="text-xs text-neutral-500">Customers</p>
            </div>
            <div className="w-px bg-neutral-200" />
            <div className="text-center">
              <p className="text-xl font-bold text-secondary-500">{formatCurrency(totalRevenue)}</p>
              <p className="text-xs text-neutral-500">Total Revenue</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input
              type="text"
              placeholder="Search customers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-4 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-sm placeholder:text-neutral-400 focus:bg-white focus:border-primary-600 transition-all w-56"
            />
          </div>
          <button
            onClick={openAdd}
            className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 transition-all shadow-md text-sm"
          >
            <Plus className="w-4 h-4" />
            Add Customer
          </button>
        </div>
      </div>

      {/* Customer list */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-neutral-400">
            <Users className="w-16 h-16 mb-4 opacity-30" />
            <p className="font-heading font-bold text-lg text-neutral-600 mb-1">
              {searchQuery ? 'No customers found' : 'No customers yet'}
            </p>
            <p className="text-sm">
              {searchQuery ? 'Try a different search.' : 'Click "Add Customer" to get started.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {/* Table header */}
            <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] gap-4 px-4 py-2 text-xs font-semibold text-neutral-400 uppercase tracking-wide">
              <span>Customer</span>
              <span>Phone</span>
              <span>Email</span>
              <span className="text-right">Orders</span>
              <span className="text-right">Total Spent</span>
              <span></span>
            </div>

            {filtered.map((customer) => (
              <div key={customer.id} className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
                {/* Row */}
                <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] gap-4 px-4 py-3 items-center">
                  <button
                    onClick={() => handleExpand(customer.id)}
                    className="flex items-center gap-3 text-left hover:text-primary-600 transition-colors"
                  >
                    <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                      <User className="w-4 h-4 text-primary-600" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-800 truncate">{customer.name}</p>
                      {customer.notes && (
                        <p className="text-xs text-neutral-400 truncate">{customer.notes}</p>
                      )}
                    </div>
                    {expandedId === customer.id
                      ? <ChevronUp className="w-4 h-4 text-neutral-400 flex-shrink-0" />
                      : <ChevronDown className="w-4 h-4 text-neutral-400 flex-shrink-0" />
                    }
                  </button>

                  <p className="text-sm text-neutral-600">{customer.phone || <span className="text-neutral-300">—</span>}</p>
                  <p className="text-sm text-neutral-600 truncate">{customer.email || <span className="text-neutral-300">—</span>}</p>
                  <p className="text-sm font-medium text-neutral-700 text-right">{customer.transaction_count}</p>
                  <p className="text-sm font-semibold text-secondary-500 text-right">{formatCurrency(customer.total_spent)}</p>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(customer)}
                      className="p-1.5 text-neutral-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-all"
                      aria-label="Edit customer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(customer.id)}
                      className="p-1.5 text-neutral-400 hover:text-danger-500 hover:bg-danger-500/10 rounded-lg transition-all"
                      aria-label="Delete customer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Expanded transaction history */}
                {expandedId === customer.id && (
                  <div className="border-t border-neutral-100 px-4 py-3 bg-neutral-50">
                    <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-3 flex items-center gap-2">
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Transaction History
                    </p>
                    {txnLoading ? (
                      <div className="flex items-center justify-center py-4">
                        <div className="animate-spin w-5 h-5 border-2 border-primary-600 border-t-transparent rounded-full" />
                      </div>
                    ) : expandedTxns.length === 0 ? (
                      <p className="text-sm text-neutral-400 py-2">No transactions linked to this customer yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {expandedTxns.map((t) => (
                          <div key={t.id} className="flex items-center justify-between text-sm bg-white rounded-lg px-3 py-2 border border-neutral-100">
                            <div>
                              <span className="font-medium text-neutral-700">{t.transaction_number}</span>
                              <span className="text-neutral-400 ml-2">{formatDate(t.transaction_date)}</span>
                            </div>
                            <div className="flex items-center gap-4">
                              <span className="text-xs text-neutral-400 capitalize">{t.payment_method}</span>
                              <span className="font-semibold text-secondary-500">{formatCurrency(t.total)}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <CustomerModal
          customer={editingCustomer}
          onClose={() => { setShowModal(false); setEditingCustomer(null); }}
          onSave={handleSave}
        />
      )}

      {/* Delete confirmation */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6">
            <h3 className="font-heading font-bold text-lg text-neutral-800 mb-2">Delete Customer?</h3>
            <p className="text-sm text-neutral-500 mb-5">
              This will remove the customer record. Their past transactions will remain but will no longer be linked.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm)}
                className="flex-1 py-2.5 bg-danger-500 text-white font-semibold rounded-xl hover:bg-danger-600 transition-all text-sm"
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

function CustomerModal({ customer, onClose, onSave }) {
  const [form, setForm] = useState({
    name: customer?.name || '',
    phone: customer?.phone || '',
    email: customer?.email || '',
    notes: customer?.notes || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('Name is required'); return; }
    setSaving(true);
    setError('');
    try {
      let res;
      if (customer) {
        res = await fetch(`${API}/${customer.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        });
      } else {
        res = await fetch(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        });
      }
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Save failed');
      }
      const saved = await res.json();
      onSave(customer ? { ...customer, ...form } : saved);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 page-enter">
        <div className="px-6 py-5 border-b border-neutral-100 flex items-center justify-between">
          <h2 className="font-heading font-bold text-lg text-neutral-800">
            {customer ? 'Edit Customer' : 'New Customer'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          <div>
            <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">
              Full Name <span className="text-danger-500">*</span>
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Jane Wambui"
                autoFocus
                className="input-field pl-9"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">Phone</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="e.g. 0712 345 678"
                className="input-field pl-9"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="e.g. jane@example.com"
                className="input-field pl-9"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">Notes</label>
            <div className="relative">
              <StickyNote className="absolute left-3 top-3 w-4 h-4 text-neutral-400" />
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Optional notes..."
                className="input-field pl-9 resize-none"
              />
            </div>
          </div>

          {error && (
            <p className="text-sm text-danger-500 bg-danger-500/10 px-3 py-2 rounded-lg">{error}</p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 transition-all shadow-md text-sm disabled:opacity-60"
            >
              {saving ? 'Saving...' : customer ? 'Save Changes' : 'Add Customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
