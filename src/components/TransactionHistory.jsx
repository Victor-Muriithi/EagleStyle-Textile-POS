import React, { useState, useEffect } from 'react';
import {
  Search, Eye, X, Download, Printer, RefreshCw, Receipt,
  CreditCard, Banknote, Smartphone, ChevronDown,
  Clock, CheckCircle, User,
} from 'lucide-react';
import { getTransactions, getTransaction, updateTransaction } from '../utils/api';
import { formatCurrency, formatDateTime } from '../utils/formatter';
import { downloadReceipt, printReceipt } from '../utils/pdf';

const paymentIcon = { Cash: Banknote, Card: CreditCard, Digital: Smartphone };
const paymentColor = {
  Cash: 'text-secondary-500 bg-secondary-500/10',
  Card: 'text-primary-600 bg-primary-600/10',
  Digital: 'text-warning-500 bg-warning-500/10',
};

export default function TransactionHistory() {
  const [transactions, setTransactions] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedTxn, setSelectedTxn] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [markingPaid, setMarkingPaid] = useState(null);

  useEffect(() => {
    loadTransactions();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [transactions, search, paymentFilter, statusFilter, dateFrom, dateTo]);

  const loadTransactions = async () => {
    setLoading(true);
    try {
      const data = await getTransactions();
      setTransactions(data);
    } catch (err) {
      console.error('Failed to load transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let list = [...transactions];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (t) =>
          t.transaction_number.toLowerCase().includes(q) ||
          t.payment_method?.toLowerCase().includes(q) ||
          t.customer_name?.toLowerCase().includes(q) ||
          t.payment_reference?.toLowerCase().includes(q)
      );
    }
    if (paymentFilter !== 'All') {
      list = list.filter((t) => t.payment_method === paymentFilter);
    }
    if (statusFilter !== 'All') {
      list = list.filter((t) => (t.status || 'completed') === statusFilter);
    }
    if (dateFrom) {
      list = list.filter((t) => t.transaction_date.slice(0, 10) >= dateFrom);
    }
    if (dateTo) {
      list = list.filter((t) => t.transaction_date.slice(0, 10) <= dateTo);
    }
    setFiltered(list);
  };

  const handleMarkPaid = async (txn) => {
    setMarkingPaid(txn.id);
    try {
      await updateTransaction(txn.id, { status: 'completed' });
      setTransactions(prev => prev.map(t => t.id === txn.id ? { ...t, status: 'completed' } : t));
    } catch (err) {
      console.error('Failed to mark as paid:', err);
    } finally {
      setMarkingPaid(null);
    }
  };

  const handleViewDetail = async (txn, showModal = false) => {
    setDetailLoading(true);
    try {
      const detail = await getTransaction(txn.id);
      setSelectedTxn({ ...detail, _showModal: showModal });
    } catch (err) {
      console.error('Failed to load transaction detail:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  const totalRevenue = filtered.reduce((sum, t) => sum + Number(t.total), 0);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex-shrink-0 px-6 py-4 bg-white border-b border-neutral-200">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input
              type="text"
              placeholder="Search by receipt # or payment..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
            />
          </div>

          {/* Payment filter */}
          <div className="flex gap-1.5">
            {['All', 'Cash', 'Card', 'Digital'].map((m) => (
              <button
                key={m}
                onClick={() => setPaymentFilter(m)}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  paymentFilter === m
                    ? 'bg-primary-600 text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {/* Status filter */}
          <div className="flex gap-1.5">
            {['All', 'completed', 'pending'].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-all capitalize ${
                  statusFilter === s
                    ? s === 'pending' ? 'bg-amber-500 text-white' : 'bg-primary-600 text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                {s === 'All' ? 'All Status' : s}
              </button>
            ))}
          </div>

          {/* Date range */}
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-2 py-2 rounded-lg border border-neutral-200 text-xs focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 text-neutral-600"
              title="From date"
            />
            <span className="text-neutral-400 text-xs">–</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-2 py-2 rounded-lg border border-neutral-200 text-xs focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 text-neutral-600"
              title="To date"
            />
            {(dateFrom || dateTo) && (
              <button
                onClick={() => { setDateFrom(''); setDateTo(''); }}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 transition-all"
                title="Clear dates"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            onClick={loadTransactions}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 bg-neutral-100 hover:bg-neutral-200 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {/* Summary bar */}
        <div className="flex items-center gap-6 mt-3 text-sm text-neutral-500">
          <span>
            <span className="font-semibold text-neutral-800">{filtered.length}</span> transaction{filtered.length !== 1 ? 's' : ''}
          </span>
          <span>
            Total:{' '}
            <span className="font-semibold text-secondary-500">{formatCurrency(totalRevenue)}</span>
          </span>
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
            <Receipt className="w-12 h-12 mb-3 opacity-30" />
            <p className="font-medium">No transactions found</p>
            <p className="text-sm mt-1">Try adjusting your search filters</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 border-b border-neutral-200 sticky top-0 z-10">
              <tr>
                <th className="w-8 px-4 py-3" />
                <th className="text-left px-2 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Receipt #</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Customer</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Date & Time</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Payment</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Status</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Total</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {(() => {
                // Group by date (YYYY-MM-DD)
                const groups = [];
                const seen = {};
                for (const txn of filtered) {
                  const day = txn.transaction_date.slice(0, 10);
                  if (!seen[day]) {
                    seen[day] = { day, txns: [], total: 0 };
                    groups.push(seen[day]);
                  }
                  seen[day].txns.push(txn);
                  seen[day].total += Number(txn.total);
                }
                return groups.map(({ day, txns, total }) => (
                  <React.Fragment key={day}>
                    {/* ── Day separator ── */}
                    <tr className="bg-primary-600/5 border-t-2 border-primary-600/20">
                      <td colSpan={8} className="px-6 py-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-primary-700 uppercase tracking-wide">
                            {new Date(day + 'T12:00:00').toLocaleDateString('en-KE', {
                              weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
                            })}
                          </span>
                          <span className="text-xs font-bold text-primary-700">
                            {txns.length} sale{txns.length !== 1 ? 's' : ''} · Day Total: {formatCurrency(total)}
                          </span>
                        </div>
                      </td>
                    </tr>
                    {txns.map((txn) => {
                      const Icon = paymentIcon[txn.payment_method] || Banknote;
                      const colorClass = paymentColor[txn.payment_method] || paymentColor.Cash;
                      const isExpanded = expandedId === txn.id;
                      const isPending  = (txn.status || 'completed') === 'pending';

                      const handleRowClick = () => {
                        const nowExpanded = !isExpanded;
                        setExpandedId(nowExpanded ? txn.id : null);
                        if (nowExpanded && selectedTxn?.id !== txn.id) handleViewDetail(txn, false);
                      };

                      return (
                        <React.Fragment key={txn.id}>
                          <tr
                            onClick={handleRowClick}
                            className={`bg-white hover:bg-primary-50/40 transition-colors cursor-pointer select-none
                              ${isPending ? 'border-l-2 border-l-amber-400' : ''}
                              ${isExpanded ? 'bg-primary-50/30' : ''}`}
                          >
                            {/* Chevron */}
                            <td className="px-4 py-3 w-8">
                              <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                            </td>
                            <td className="px-2 py-3 font-mono text-xs text-neutral-700 font-medium whitespace-nowrap">
                              {txn.transaction_number}
                            </td>
                            <td className="px-4 py-3">
                              {txn.customer_name ? (
                                <span className="flex items-center gap-1.5 text-sm text-neutral-700">
                                  <User className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
                                  {txn.customer_name}
                                </span>
                              ) : (
                                <span className="text-xs text-neutral-300">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-neutral-500 whitespace-nowrap text-xs">
                              {formatDateTime(txn.transaction_date)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="space-y-1">
                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${colorClass}`}>
                                  <Icon className="w-3 h-3" />
                                  {txn.payment_method}
                                </span>
                                {txn.payment_reference && (
                                  <p className="text-xs text-neutral-400 font-mono pl-1">{txn.payment_reference}</p>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {isPending ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                                  <Clock className="w-3 h-3" />
                                  Pending
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-secondary-500/10 text-secondary-600">
                                  <CheckCircle className="w-3 h-3" />
                                  Paid
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-neutral-800">
                              {formatCurrency(txn.total)}
                            </td>
                            <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                              <div className="flex items-center justify-center gap-1.5">
                                {isPending && (
                                  <button
                                    onClick={() => handleMarkPaid(txn)}
                                    disabled={markingPaid === txn.id}
                                    className="px-2 py-1 rounded-lg text-xs font-medium bg-secondary-500 text-white hover:bg-secondary-600 disabled:opacity-60 transition-all"
                                  >
                                    {markingPaid === txn.id ? '...' : 'Mark Paid'}
                                  </button>
                                )}
                                <button
                                  onClick={() => handleViewDetail(txn, true)}
                                  className="p-1.5 rounded-lg text-neutral-400 hover:text-primary-600 hover:bg-primary-50 transition-all"
                                  title="Full receipt"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>

                          {/* ── Expanded line items ── */}
                          {isExpanded && (
                            <tr className="bg-primary-50/20">
                              <td colSpan={8} className="px-0 py-0">
                                {detailLoading && selectedTxn?.id !== txn.id ? (
                                  <div className="flex items-center gap-2 px-16 py-3 text-sm text-neutral-400">
                                    <div className="animate-spin w-4 h-4 border-2 border-primary-600 border-t-transparent rounded-full" />
                                    Loading items...
                                  </div>
                                ) : selectedTxn?.id === txn.id && selectedTxn.items?.length > 0 ? (
                                  <div className="px-16 py-3 border-t border-primary-100">
                                    <table className="w-full max-w-lg text-xs">
                                      <thead>
                                        <tr className="text-neutral-400">
                                          <th className="text-left pb-1.5 font-semibold">Item</th>
                                          <th className="text-right pb-1.5 font-semibold pr-8">Qty</th>
                                          <th className="text-right pb-1.5 font-semibold pr-8">Unit Price</th>
                                          <th className="text-right pb-1.5 font-semibold">Total</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-neutral-100">
                                        {selectedTxn.items.map((item, i) => (
                                          <tr key={i}>
                                            <td className="py-1.5 text-neutral-700 font-medium">
                                              {item.product_name}
                                              {item.color && <span className="text-neutral-400 font-normal"> · {item.color}</span>}
                                              {item.size  && <span className="text-neutral-400 font-normal"> · {item.size}</span>}
                                            </td>
                                            <td className="py-1.5 text-right pr-8 text-neutral-600">{item.quantity}</td>
                                            <td className="py-1.5 text-right pr-8 text-neutral-600">{formatCurrency(item.unit_price)}</td>
                                            <td className="py-1.5 text-right font-semibold text-neutral-800">{formatCurrency(item.line_total)}</td>
                                          </tr>
                                        ))}
                                      </tbody>
                                      <tfoot>
                                        <tr className="border-t border-neutral-200">
                                          <td colSpan={3} className="pt-2 text-right pr-8 text-neutral-500 font-semibold">Total</td>
                                          <td className="pt-2 text-right font-bold text-primary-600">{formatCurrency(txn.total)}</td>
                                        </tr>
                                      </tfoot>
                                    </table>
                                  </div>
                                ) : null}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </React.Fragment>
                ));
              })()}
            </tbody>
          </table>
        )}
      </div>

      {/* Receipt Detail Modal */}
      {selectedTxn && selectedTxn._showModal && (
        <ReceiptDetailModal
          txn={selectedTxn}
          onClose={() => setSelectedTxn(prev => prev ? { ...prev, _showModal: false } : null)}
        />
      )}
    </div>
  );
}

function ReceiptDetailModal({ txn, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
          <h2 className="font-heading font-bold text-lg text-neutral-800">Receipt Details</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 py-5">
          <div className="bg-neutral-50 rounded-xl p-5 border border-neutral-200">
            <div className="text-center mb-4">
              <h3 className="font-heading font-bold text-base text-neutral-800">TEXTILE POS SYSTEM</h3>
              <p className="text-xs text-neutral-500">Eagle Style Textile</p>
              <p className="text-xs text-neutral-400 mt-1">Receipt #{txn.transaction_number}</p>
              <p className="text-xs text-neutral-400">{formatDateTime(txn.transaction_date)}</p>
            </div>
            <div className="border-t border-neutral-300 pt-3 space-y-1.5">
              {txn.items?.map((item, i) => (
                <div key={i} className="flex justify-between text-xs">
                  <span className="text-neutral-600">{item.product_name} × {item.quantity}</span>
                  <span className="text-neutral-800">{formatCurrency(item.line_total)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-neutral-300 mt-3 pt-3">
              <div className="flex justify-between text-xs text-neutral-500">
                <span>Subtotal</span><span>{formatCurrency(txn.subtotal)}</span>
              </div>
              {Number(txn.tax_amount) > 0 && (
                <div className="flex justify-between text-xs text-neutral-500">
                  <span>VAT</span><span>{formatCurrency(txn.tax_amount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-neutral-800 mt-2">
                <span>TOTAL</span><span>{formatCurrency(txn.total)}</span>
              </div>
            </div>
            <div className="border-t border-neutral-300 mt-3 pt-3 text-center">
              <p className="text-xs text-neutral-500">Payment: {txn.payment_method}</p>
              {txn.payment_reference && (
                <p className="text-xs text-neutral-400 mt-0.5">Ref: {txn.payment_reference}</p>
              )}
              {txn.customer_name && (
                <p className="text-xs text-neutral-400 mt-0.5">Customer: {txn.customer_name}</p>
              )}
              {(txn.status || 'completed') === 'pending' && (
                <p className="text-xs font-semibold text-amber-600 mt-1">⚠ PAYMENT PENDING</p>
              )}
              <p className="text-xs text-neutral-400 mt-1">Thank you for your purchase!</p>
            </div>
          </div>
          <div className="flex gap-2 mt-5">
            <button
              onClick={async () => { await downloadReceipt(txn); }}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all"
            >
              <Download className="w-4 h-4" />
              Download
            </button>
            <button
              onClick={async () => { await printReceipt(txn); }}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
          </div>
          <button
            onClick={onClose}
            className="w-full mt-3 py-2.5 bg-neutral-100 text-neutral-700 font-medium rounded-xl hover:bg-neutral-200 transition-all text-sm"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
