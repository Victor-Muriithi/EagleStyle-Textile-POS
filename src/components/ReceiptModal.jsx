import React from 'react';
import { X, Download, Printer, CheckCircle, Clock, User } from 'lucide-react';
import { formatCurrency } from '../utils/formatter';
import { downloadReceipt, printReceipt } from '../utils/pdf';

export default function ReceiptModal({ transaction, totals, customerName, onClose, onComplete }) {
  const isPending = transaction?.status === 'pending';

  const handleDownload = async () => {
    if (transaction) await downloadReceipt({ ...transaction, customer_name: customerName });
  };

  const handlePrint = async () => {
    if (transaction) await printReceipt({ ...transaction, customer_name: customerName });
  };

  const handleDone = () => {
    onComplete();
    onClose();
  };

  if (!transaction) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto page-enter">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
          <h2 className="font-heading font-bold text-lg text-neutral-800">Receipt</h2>
          <button
            onClick={handleDone}
            className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5">
          {/* Status indicator */}
          <div className={`flex items-center gap-2 mb-4 ${isPending ? 'text-warning-500' : 'text-secondary-500'}`}>
            {isPending
              ? <><Clock className="w-5 h-5" /><span className="text-sm font-semibold">Saved as Pending — payment not yet received</span></>
              : <><CheckCircle className="w-5 h-5" /><span className="text-sm font-semibold">Sale completed successfully</span></>
            }
          </div>

          <div className="bg-neutral-50 rounded-xl p-5 border border-neutral-200">
            {/* Receipt header */}
            <div className="text-center mb-4">
              <h3 className="font-heading font-bold text-base text-neutral-800">TEXTILE POS SYSTEM</h3>
              <p className="text-xs text-neutral-500">Eagle Style Textile</p>
              <p className="text-xs text-neutral-400 mt-1">Receipt #{transaction.transaction_number}</p>
              <p className="text-xs text-neutral-400">
                {new Date(transaction.transaction_date).toLocaleString('en-KE')}
              </p>
              {isPending && (
                <span className="inline-block mt-1.5 px-2 py-0.5 bg-warning-500/10 text-warning-600 text-xs font-semibold rounded-full">
                  PENDING PAYMENT
                </span>
              )}
            </div>

            {/* Customer */}
            {(customerName || transaction.customer_name) && (
              <div className="border-t border-neutral-200 pt-2 mb-2 flex items-center gap-1.5">
                <User className="w-3 h-3 text-neutral-400" />
                <p className="text-xs text-neutral-500">
                  Customer: <span className="font-medium text-neutral-700">{customerName || transaction.customer_name}</span>
                </p>
              </div>
            )}

            {/* Items */}
            <div className="border-t-2 border-black pt-3 space-y-1.5">
              {transaction.items?.map((item, i) => (
                <div key={i} className="flex justify-between text-xs">
                  <span className="font-semibold text-neutral-900">
                    {item.product_name}
                    {item.color ? <span className="font-normal text-neutral-600"> · {item.color}</span> : null}
                    {' '}× {item.quantity}
                  </span>
                  <span className="font-bold text-neutral-900">{formatCurrency(item.line_total)}</span>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="border-t-2 border-black mt-3 pt-3">
              {Number(transaction.tax_amount) > 0 ? (
                <>
                  <div className="flex justify-between text-xs font-medium text-neutral-800">
                    <span>Subtotal</span>
                    <span>{formatCurrency(transaction.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-xs font-medium text-neutral-800">
                    <span>VAT</span>
                    <span>{formatCurrency(transaction.tax_amount)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-xs font-medium text-neutral-700">
                  <span>No VAT applied</span>
                  <span>{formatCurrency(transaction.subtotal)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold text-neutral-900 mt-2 border-t border-black pt-2">
                <span>TOTAL</span>
                <span>{formatCurrency(transaction.total)}</span>
              </div>
            </div>

            <div className="border-t-2 border-black mt-3 pt-3 space-y-1 text-center">
              <p className="text-xs font-semibold text-neutral-800">Payment: {transaction.payment_method}</p>
              {transaction.payment_reference && (
                <p className="text-xs font-medium text-neutral-700">Ref: {transaction.payment_reference}</p>
              )}
              <p className="text-xs font-medium text-neutral-700 mt-1">Thank you for your purchase!</p>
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
      </div>
    </div>
  );
}
