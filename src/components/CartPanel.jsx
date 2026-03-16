import React, { useState } from 'react';
import { Minus, Plus, Trash2, ShoppingCart, User, CreditCard, Banknote, Smartphone, Receipt } from 'lucide-react';
import { formatCurrency } from '../utils/formatter';

const PAYMENT_METHODS = [
  { id: 'Cash', label: 'Cash', icon: Banknote },
  { id: 'Card', label: 'Card', icon: CreditCard },
  { id: 'Digital', label: 'Digital', icon: Smartphone },
];

function getSettingsTaxRate() {
  try {
    const stored = localStorage.getItem('pos_settings');
    const settings = stored ? JSON.parse(stored) : {};
    return parseFloat(settings.taxRate || '16') / 100;
  } catch {
    return 0.16;
  }
}

export default function CartPanel({
  cart, customerName, saleActive,
  onUpdateQuantity, onRemoveItem, onClearCart, onCheckout,
}) {
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [vatEnabled, setVatEnabled] = useState(true);

  const taxRate = getSettingsTaxRate();
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax = vatEnabled ? Math.round(subtotal * taxRate * 100) / 100 : 0;
  const total = Math.round((subtotal + tax) * 100) / 100;
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const taxPct = Math.round(taxRate * 100);

  return (
    <div className="bg-white border-l border-neutral-200 flex flex-col h-full w-[340px] flex-shrink-0">
      {/* Cart Header */}
      <div className="flex-shrink-0 px-5 py-4 border-b border-neutral-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-neutral-700" />
            <h2 className="font-heading font-bold text-lg text-neutral-800">Cart</h2>
          </div>
          {itemCount > 0 && (
            <span className="badge bg-primary-600 text-white">{itemCount}</span>
          )}
        </div>

        {/* Customer name strip */}
        {customerName && (
          <div className="flex items-center gap-1.5 mt-2 px-2.5 py-1.5 bg-primary-50 rounded-lg">
            <User className="w-3.5 h-3.5 text-primary-500 flex-shrink-0" />
            <span className="text-xs font-medium text-primary-700 truncate">{customerName}</span>
          </div>
        )}
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {!saleActive ? (
          <div className="flex flex-col items-center justify-center h-full text-neutral-300">
            <ShoppingCart className="w-12 h-12 mb-3 opacity-30" />
            <p className="text-sm font-medium text-neutral-400">No active sale</p>
            <p className="text-xs mt-1 text-neutral-400">Start a new order to add items</p>
          </div>
        ) : cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-neutral-400">
            <ShoppingCart className="w-12 h-12 mb-3 opacity-30" />
            <p className="text-sm font-medium">Cart is empty</p>
            <p className="text-xs mt-1">Click products to add them</p>
          </div>
        ) : (
          <div className="space-y-3">
            {cart.map((item) => {
              const itemSubtotal = item.price * item.quantity;
              const itemVat = vatEnabled ? Math.round(itemSubtotal * taxRate * 100) / 100 : 0;
              return (
                <div
                  key={item.id}
                  className="bg-neutral-50 rounded-lg p-3 border border-neutral-100"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-neutral-800 truncate">{item.name}</p>
                      {item.color && (
                        <p className="text-xs text-neutral-400 mt-0.5">{item.color}</p>
                      )}
                      <p className="text-sm font-medium text-secondary-500 mt-1">
                        {formatCurrency(item.price)}
                      </p>
                      {vatEnabled && (
                        <p className="text-xs text-amber-600 mt-0.5">
                          +{formatCurrency(itemVat)} VAT
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => onRemoveItem(item.id)}
                      className="p-1.5 text-neutral-300 hover:text-danger-500 hover:bg-danger-500/10 rounded-lg transition-all"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Quantity controls */}
                  <div className="flex items-center justify-between mt-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        className="w-7 h-7 rounded-md bg-neutral-200 text-neutral-600 flex items-center justify-center hover:bg-neutral-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min="1"
                        max={item.stock_quantity}
                        value={item.quantity}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!isNaN(val) && val >= 1 && val <= item.stock_quantity) {
                            onUpdateQuantity(item.id, val);
                          }
                        }}
                        onFocus={(e) => e.target.select()}
                        className="w-14 text-center text-sm font-semibold text-neutral-800 border border-neutral-300 rounded-md px-1 py-0.5 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                        aria-label="Quantity"
                      />
                      <button
                        onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                        disabled={item.quantity >= item.stock_quantity}
                        className="w-7 h-7 rounded-md bg-neutral-200 text-neutral-600 flex items-center justify-center hover:bg-neutral-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-bold text-neutral-800">
                      {vatEnabled
                        ? formatCurrency(itemSubtotal + itemVat)
                        : formatCurrency(itemSubtotal)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Cart Summary */}
      {cart.length > 0 && saleActive && (
        <div className="border-t border-neutral-200 px-5 py-4 space-y-3 flex-shrink-0">
          {/* Payment method */}
          <div>
            <p className="text-xs font-semibold text-neutral-500 mb-2">Payment Method</p>
            <div className="grid grid-cols-3 gap-1.5">
              {PAYMENT_METHODS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setPaymentMethod(id)}
                  className={`flex flex-col items-center gap-1 py-2 rounded-lg border text-xs font-medium transition-all ${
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

          {/* VAT toggle */}
          <div className="flex items-center justify-between py-2 px-3 bg-neutral-50 rounded-lg border border-neutral-200">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-neutral-500" />
              <span className="text-xs font-semibold text-neutral-600">Include VAT ({taxPct}%)</span>
            </div>
            <button
              onClick={() => setVatEnabled((v) => !v)}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                vatEnabled ? 'bg-primary-600' : 'bg-neutral-300'
              }`}
              aria-label="Toggle VAT"
              role="switch"
              aria-checked={vatEnabled}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                  vatEnabled ? 'translate-x-4' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {vatEnabled ? (
            <>
              <div className="flex justify-between text-sm text-neutral-500">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm text-neutral-500">
                <span>VAT ({taxPct}%)</span>
                <span>{formatCurrency(tax)}</span>
              </div>
            </>
          ) : (
            <div className="flex justify-between text-sm text-neutral-400">
              <span>No VAT applied</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
          )}

          <div className="border-t border-neutral-200 pt-3 flex justify-between">
            <span className="text-base font-bold text-neutral-800">Total</span>
            <span className="text-lg font-bold text-secondary-500">{formatCurrency(total)}</span>
          </div>

          <button
            onClick={() => onCheckout({ subtotal, tax, total, paymentMethod, vatEnabled, taxRate })}
            className="w-full py-3 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 shadow-btn-primary hover:shadow-md transition-all"
            id="checkout-btn"
          >
            Complete Sale — {formatCurrency(total)}
          </button>
          <button
            onClick={onClearCart}
            className="w-full py-2 text-sm text-neutral-400 hover:text-danger-500 hover:bg-neutral-50 rounded-lg transition-all"
            id="clear-cart-btn"
          >
            Clear Cart
          </button>
        </div>
      )}
    </div>
  );
}
