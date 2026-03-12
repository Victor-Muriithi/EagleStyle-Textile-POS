import React, { useState, useEffect, useRef } from 'react';
import { Search, Plus, User, Receipt, X, ChevronDown } from 'lucide-react';
import ProductGrid from './ProductGrid';
import CartPanel from './CartPanel';
import ReceiptModal from './ReceiptModal';
import { getProducts, getCustomers } from '../utils/api';

export default function POSView({ currentUser }) {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showReceipt, setShowReceipt] = useState(false);
  const [checkoutTotals, setCheckoutTotals] = useState(null);
  const [loading, setLoading] = useState(true);

  // New Sale modal state
  const [showNewSaleModal, setShowNewSaleModal] = useState(false);
  const [pendingCustomerName, setPendingCustomerName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [saleActive, setSaleActive] = useState(false);

  // Customer searchable dropdown
  const [customers, setCustomers] = useState([]);
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const customerInputRef = useRef(null);
  const customerDropdownRef = useRef(null);

  useEffect(() => {
    loadProducts();
    getCustomers().then(setCustomers).catch(() => {});
  }, []);

  // Close customer dropdown when clicking outside
  useEffect(() => {
    const handleClick = (e) => {
      if (
        customerDropdownRef.current &&
        !customerDropdownRef.current.contains(e.target)
      ) {
        setCustomerDropdownOpen(false);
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

  const openNewSaleModal = () => {
    setPendingCustomerName('');
    setCustomerDropdownOpen(false);
    setShowNewSaleModal(true);
  };

  const startSale = () => {
    setCustomerName(pendingCustomerName.trim());
    setCart([]);
    setSaleActive(true);
    setShowNewSaleModal(false);
  };

  const cancelSale = () => {
    setSaleActive(false);
    setCustomerName('');
    setCart([]);
    setSearchQuery('');
  };

  const addToCart = (product) => {
    if (!saleActive) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock_quantity) return prev;
        return prev.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const updateQuantity = (id, quantity) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((item) => item.id !== id));
    } else {
      setCart((prev) => prev.map((item) => (item.id === id ? { ...item, quantity } : item)));
    }
  };

  const removeItem = (id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const clearCart = () => setCart([]);

  const handleCheckout = (totals) => {
    setCheckoutTotals(totals);
    setShowReceipt(true);
  };

  const handleSaleComplete = () => {
    setCart([]);
    setShowReceipt(false);
    setCheckoutTotals(null);
    setSaleActive(false);
    setCustomerName('');
    loadProducts(); // Refresh stock
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="flex h-full page-enter">
      {/* Product area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Toolbar: search + sale controls */}
        <div className="px-6 py-4 flex items-center gap-3 border-b border-neutral-100 bg-white">
          <div className="relative flex-1 max-w-lg">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input
              type="text"
              placeholder="Search by name, SKU, color..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm placeholder:text-neutral-400 focus:bg-white focus:border-primary-600 transition-all"
              id="pos-search"
              disabled={!saleActive}
            />
          </div>

          {saleActive ? (
            <div className="flex items-center gap-2">
              {customerName && (
                <div className="flex items-center gap-1.5 px-3 py-2 bg-primary-50 border border-primary-200 rounded-lg text-sm">
                  <User className="w-3.5 h-3.5 text-primary-600" />
                  <span className="font-medium text-primary-700">{customerName}</span>
                </div>
              )}
              <button
                onClick={cancelSale}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-neutral-500 border border-neutral-200 hover:bg-neutral-100 transition-all"
              >
                <X className="w-3.5 h-3.5" />
                Cancel Sale
              </button>
            </div>
          ) : (
            <button
              onClick={openNewSaleModal}
              className="flex items-center gap-2 px-4 py-2.5 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 transition-all shadow-md text-sm"
            >
              <Plus className="w-4 h-4" />
              New Order
            </button>
          )}
        </div>

        {/* Empty state when no active sale */}
        {!saleActive ? (
          <div className="flex-1 flex flex-col items-center justify-center text-neutral-400">
            <div className="w-20 h-20 rounded-2xl bg-neutral-100 flex items-center justify-center mb-5">
              <Receipt className="w-10 h-10 opacity-40" />
            </div>
            <h2 className="font-heading font-bold text-xl text-neutral-600 mb-2">Ready to Sell</h2>
            <p className="text-sm text-neutral-400 mb-6 text-center max-w-xs">
              Click <span className="font-semibold text-neutral-500">"New Order"</span> to start a new sale — enter the customer's details and begin adding products.
            </p>
            <button
              onClick={openNewSaleModal}
              className="flex items-center gap-2 px-6 py-3 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 shadow-md transition-all"
            >
              <Plus className="w-5 h-5" />
              Start New Order
            </button>
          </div>
        ) : (
          /* Products grid */
          <div className="flex-1 overflow-y-auto px-6 pb-6 pt-4">
            <ProductGrid
              products={products}
              searchQuery={searchQuery}
              onAddToCart={addToCart}
            />
          </div>
        )}
      </div>

      {/* Cart Panel */}
      <CartPanel
        cart={cart}
        customerName={customerName}
        saleActive={saleActive}
        onUpdateQuantity={updateQuantity}
        onRemoveItem={removeItem}
        onClearCart={clearCart}
        onCheckout={handleCheckout}
      />

      {/* New Sale Modal */}
      {showNewSaleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4">
            <div className="px-6 py-5 border-b border-neutral-100 flex items-center justify-between">
              <div>
                <h2 className="font-heading font-bold text-lg text-neutral-800">New Order</h2>
                <p className="text-sm text-neutral-500 mt-0.5">Start a new customer sale</p>
              </div>
              <button
                onClick={() => setShowNewSaleModal(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4">
              <div>
                <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">
                  Customer <span className="font-normal text-neutral-400">(optional)</span>
                </label>
                <div className="relative" ref={customerDropdownRef}>
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none z-10" />
                  <input
                    ref={customerInputRef}
                    type="text"
                    value={pendingCustomerName}
                    onChange={(e) => {
                      setPendingCustomerName(e.target.value);
                      setCustomerDropdownOpen(true);
                    }}
                    onFocus={() => setCustomerDropdownOpen(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { setCustomerDropdownOpen(false); startSale(); }
                      if (e.key === 'Escape') setCustomerDropdownOpen(false);
                    }}
                    placeholder="Search or type customer name..."
                    autoFocus
                    autoComplete="off"
                    className="w-full pl-9 pr-8 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 transition-all"
                  />
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none" />

                  {/* Dropdown list */}
                  {customerDropdownOpen && (() => {
                    const q = pendingCustomerName.trim().toLowerCase();
                    const filtered = customers.filter(c =>
                      !q ||
                      c.name.toLowerCase().includes(q) ||
                      (c.phone && c.phone.includes(q))
                    );
                    if (filtered.length === 0) return null;
                    return (
                      <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-neutral-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                        {filtered.map(c => (
                          <li key={c.id}>
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setPendingCustomerName(c.name);
                                setCustomerDropdownOpen(false);
                              }}
                              className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-primary-50 transition-colors"
                            >
                              <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                                <User className="w-3.5 h-3.5 text-primary-600" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-neutral-800 truncate">{c.name}</p>
                                {c.phone && <p className="text-xs text-neutral-400">{c.phone}</p>}
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    );
                  })()}
                </div>
                <p className="text-xs text-neutral-400 mt-1.5">
                  Select an existing customer or type a new name. Leave blank for walk-in.
                </p>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setShowNewSaleModal(false)}
                  className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={startSale}
                  className="flex-1 py-2.5 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 transition-all shadow-md"
                >
                  Start Sale
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {showReceipt && (
        <ReceiptModal
          cart={cart}
          totals={checkoutTotals}
          customerName={customerName}
          performedBy={currentUser?.username}
          onClose={() => setShowReceipt(false)}
          onComplete={handleSaleComplete}
        />
      )}
    </div>
  );
}
