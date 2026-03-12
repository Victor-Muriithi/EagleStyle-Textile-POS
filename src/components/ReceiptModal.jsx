import React, { useState } from 'react';
import { X, Download, Printer, CheckCircle, User } from 'lucide-react';
import { formatCurrency } from '../utils/formatter';
import { createTransaction } from '../utils/api';
import { downloadReceipt, printReceipt } from '../utils/pdf';

export default function ReceiptModal({ cart, totals, customerName, performedBy, onClose, onComplete }) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');

  const handleCompleteSale = async () => {
    setIsProcessing(true);
    setError('');
    try {
      const data = {
        items: cart.map((item) => ({
          product_id: item.id,
          quantity: item.quantity,
          unit_price: item.price,
        })),
        payment_method: totals.paymentMethod || 'Cash',
        customer_name: customerName || null,
        performed_by: performedBy || 'cashier',
      };
      const result = await createTransaction(data);
      setReceipt(result);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to complete sale');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (receipt) downloadReceipt({ ...receipt, customer_name: customerName });
  };

  const handlePrint = () => {
    if (receipt) printReceipt({ ...receipt, customer_name: customerName });
  };

  const handleDone = () => {
    onComplete();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto page-enter">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
          <h2 className="font-heading font-bold text-lg text-neutral-800">
            {receipt ? 'Receipt' : 'Confirm Sale'}
          </h2>
          <button
            onClick={receipt ? handleDone : onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-all"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!receipt ? (
          /* Confirm Sale View */
          <div className="px-6 py-5">
            {/* Customer name */}
            {customerName && (
              <div className="flex items-center gap-2 mb-4 px-3 py-2.5 bg-primary-50 rounded-xl border border-primary-100">
                <User className="w-4 h-4 text-primary-500" />
                <div>
                  <p className="text-xs text-primary-500 font-medium">Customer</p>
                  <p className="text-sm font-semibold text-primary-700">{customerName}</p>
                </div>
              </div>
            )}

            {/* Order Summary */}
            <div className="space-y-2 mb-5">
              <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-3">Order Items</p>
              {cart.map((item) => (
                <div key={item.id} className="flex justify-between text-sm">
                  <span className="text-neutral-600">
                    {item.name}
                    {item.color ? <span className="text-neutral-400"> · {item.color}</span> : null}
                    {' '}<span className="font-medium">× {item.quantity}</span>
                  </span>
                  <span className="text-neutral-800 font-medium">
                    {formatCurrency(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="border-t border-neutral-200 pt-3 space-y-1.5">
              {totals.vatEnabled ? (
                <>
                  <div className="flex justify-between text-sm text-neutral-500">
                    <span>Subtotal</span>
                    <span>{formatCurrency(totals.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-neutral-500">
                    <span>VAT ({Math.round((totals.taxRate || 0.16) * 100)}%)</span>
                    <span>{formatCurrency(totals.tax)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-sm text-neutral-400">
                  <span>No VAT applied</span>
                  <span>{formatCurrency(totals.subtotal)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-neutral-200 mt-1">
                <span className="font-bold text-neutral-800">Total</span>
                <span className="text-lg font-bold text-secondary-500">
                  {formatCurrency(totals.total)}
                </span>
              </div>
              <div className="flex justify-between text-sm text-neutral-400 pt-1">
                <span>Payment</span>
                <span className="font-medium text-neutral-600">{totals.paymentMethod || 'Cash'}</span>
              </div>
            </div>

            {error && (
              <div className="mt-4 p-3 bg-danger-500/10 text-danger-500 text-sm rounded-lg">
                {error}
              </div>
            )}

            <button
              onClick={handleCompleteSale}
              disabled={isProcessing}
              className="w-full mt-5 py-3 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 shadow-btn-primary disabled:opacity-60 disabled:cursor-not-allowed transition-all"
              id="confirm-sale-btn"
            >
              {isProcessing ? 'Processing...' : `Confirm & Complete — ${formatCurrency(totals.total)}`}
            </button>
            <button
              onClick={onClose}
              className="w-full mt-2 py-2 text-sm text-neutral-400 hover:text-neutral-600 hover:bg-neutral-50 rounded-lg transition-all"
            >
              Back to Cart
            </button>
          </div>
        ) : (
          /* Receipt View */
          <div className="px-6 py-5">
            {/* Success indicator */}
            <div className="flex items-center gap-2 mb-4 text-secondary-500">
              <CheckCircle className="w-5 h-5" />
              <span className="text-sm font-semibold">Sale completed successfully</span>
            </div>

            <div className="bg-neutral-50 rounded-xl p-5 border border-neutral-200">
              {/* Receipt header */}
              <div className="text-center mb-4">
                <h3 className="font-heading font-bold text-base text-neutral-800">TEXTILE POS SYSTEM</h3>
                <p className="text-xs text-neutral-500">Eagle Style Textile</p>
                <p className="text-xs text-neutral-400 mt-1">Receipt #{receipt.transaction_number}</p>
                <p className="text-xs text-neutral-400">
                  {new Date(receipt.transaction_date).toLocaleString('en-KE')}
                </p>
              </div>

              {/* Customer */}
              {(customerName || receipt.customer_name) && (
                <div className="border-t border-neutral-200 pt-2 mb-2">
                  <p className="text-xs text-neutral-500">
                    Customer: <span className="font-medium text-neutral-700">{customerName || receipt.customer_name}</span>
                  </p>
                </div>
              )}

              {/* Items */}
              <div className="border-t border-neutral-300 pt-3 space-y-1.5">
                {receipt.items?.map((item, i) => (
                  <div key={i} className="flex justify-between text-xs">
                    <span className="text-neutral-600">
                      {item.product_name} × {item.quantity}
                    </span>
                    <span className="text-neutral-800">{formatCurrency(item.line_total)}</span>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="border-t border-neutral-300 mt-3 pt-3">
                {Number(receipt.tax_amount) > 0 ? (
                  <>
                    <div className="flex justify-between text-xs text-neutral-500">
                      <span>Subtotal</span>
                      <span>{formatCurrency(receipt.subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-neutral-500">
                      <span>VAT</span>
                      <span>{formatCurrency(receipt.tax_amount)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-xs text-neutral-400">
                    <span>No VAT applied</span>
                    <span>{formatCurrency(receipt.subtotal)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-neutral-800 mt-2">
                  <span>TOTAL</span>
                  <span>{formatCurrency(receipt.total)}</span>
                </div>
              </div>

              <div className="border-t border-neutral-300 mt-3 pt-3 text-center">
                <p className="text-xs text-neutral-500">Payment: {receipt.payment_method}</p>
                <p className="text-xs text-neutral-400 mt-1">Thank you for your purchase!</p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2 mt-5">
              <button
                onClick={handleDownload}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all"
              >
                <Download className="w-4 h-4" />
                Download PDF
              </button>
              <button
                onClick={handlePrint}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all"
              >
                <Printer className="w-4 h-4" />
                Print
              </button>
            </div>
            <button
              onClick={handleDone}
              className="w-full mt-3 py-3 bg-secondary-500 text-white font-semibold rounded-xl hover:bg-secondary-600 transition-all"
              id="receipt-done-btn"
            >
              Done — New Sale
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
