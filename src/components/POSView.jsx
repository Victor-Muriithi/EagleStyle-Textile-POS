import React, { useState, useEffect, useRef } from 'react';
import {
  Plus, User, X, ChevronDown, Trash2, Receipt,
  CheckCircle, CreditCard, Banknote, Smartphone, Clock, Search, Edit2,
  Layers, Package, Scale,
} from 'lucide-react';
import ReceiptModal from './ReceiptModal';
import { getProducts, getCustomers, createTransaction, getMaterialColors, getVariants } from '../utils/api';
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
  { id: 'Cash',    label: 'Cash',    icon: Banknote },
  { id: 'Card',    label: 'Card',    icon: CreditCard },
  { id: 'Digital', label: 'Digital', icon: Smartphone },
];

function cartKey(productId, color, saleMode) {
  return `mat-${productId}-${color}-${saleMode}`;
}

export default function POSView({ currentUser }) {
  const [products, setProducts]   = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading]     = useState(true);

  // Sale modal
  const [showSaleModal, setShowSaleModal]         = useState(false);
  const [customerInput, setCustomerInput]         = useState('');
  const [customerName, setCustomerName]           = useState('');
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [cart, setCart]   = useState([]);
  const [notes, setNotes] = useState('');
  const [vatEnabled, setVatEnabled] = useState(false);
  const customerRef = useRef(null);

  // Add-item row — product search
  const [showAddRow, setShowAddRow]       = useState(false);
  const [addSearch, setAddSearch]         = useState('');
  const [addProduct, setAddProduct]       = useState(null);
  const [addDropdownOpen, setAddDropdownOpen] = useState(false);
  const addDropdownRef = useRef(null);

  // Add-item row — material flow (new simplified)
  const [matColors, setMatColors]               = useState([]);   // [{color, total_remaining}]
  const [matColorSearch, setMatColorSearch]     = useState('');
  const [matColorSelected, setMatColorSelected] = useState(null);
  const [matColorOpen, setMatColorOpen]         = useState(false);
  const matColorRef = useRef(null);
  const [matColorsLoading, setMatColorsLoading] = useState(false);
  const [matSaleType, setMatSaleType]           = useState('cut'); // 'cut' | 'roll'
  const [matRollCount, setMatRollCount]         = useState('1');
  const [matKgInput, setMatKgInput]             = useState('');
  const [addQty, setAddQty]                     = useState('');
  const [addPriceInput, setAddPriceInput]       = useState('');
  const [pieceBulkMode, setPieceBulkMode]       = useState(false); // unit | bulk toggle

  // Variant-based piece selection
  const [addVariants, setAddVariants]           = useState([]);
  const [addVariantColor, setAddVariantColor]   = useState('');
  const [addVariantSize, setAddVariantSize]     = useState('');
  const [addVariant, setAddVariant]             = useState(null);
  const [addVariantsLoading, setAddVariantsLoading] = useState(false);
  const [addColorSearch, setAddColorSearch] = useState('');
  const [addColorOpen,   setAddColorOpen]   = useState(false);
  const addColorRef = useRef(null);

  // Inline edit row
  const [editingKey, setEditingKey] = useState(null);
  const [editQty, setEditQty]       = useState('');
  const [editPrice, setEditPrice]   = useState('');

  // Payment modal
  const [showPayment, setShowPayment]           = useState(false);
  const [paymentMethod, setPaymentMethod]       = useState('Cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentStatus, setPaymentStatus]       = useState('paid');
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentError, setPaymentError]         = useState('');

  // Receipt
  const [showReceipt, setShowReceipt]               = useState(false);
  const [completedTransaction, setCompletedTransaction] = useState(null);

  const taxRate = getSettingsTaxRate();
  const taxPct  = Math.round(taxRate * 100);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax      = vatEnabled ? Math.round(subtotal * taxRate * 100) / 100 : 0;
  const total    = Math.round((subtotal + tax) * 100) / 100;

  useEffect(() => {
    loadProducts();
    getCustomers().then(setCustomers).catch(() => {});
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (customerRef.current && !customerRef.current.contains(e.target)) setCustomerDropdownOpen(false);
      if (addDropdownRef.current && !addDropdownRef.current.contains(e.target)) setAddDropdownOpen(false);
      if (matColorRef.current && !matColorRef.current.contains(e.target)) setMatColorOpen(false);
      if (addColorRef.current && !addColorRef.current.contains(e.target)) setAddColorOpen(false);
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
    setCart([]); setCustomerInput(''); setCustomerName(''); setNotes('');
    setVatEnabled(false); setShowAddRow(false); resetAddRow();
    setEditingKey(null); setShowSaleModal(true);
    loadProducts(); // refresh stock from latest inventory state
  };

  const closeSaleModal = () => {
    if (cart.length > 0 && !window.confirm('Discard this sale?')) return;
    setShowSaleModal(false);
  };

  const resetAddRow = () => {
    setAddSearch(''); setAddProduct(null); setAddQty(''); setAddPriceInput('');
    setMatColors([]); setMatColorSearch(''); setMatColorSelected(null); setMatColorOpen(false);
    setMatSaleType('cut'); setMatRollCount('1'); setMatKgInput('');
    setPieceBulkMode(false);
    setAddVariants([]); setAddVariantColor(''); setAddVariantSize(''); setAddVariant(null);
    setAddColorSearch(''); setAddColorOpen(false);
  };

  // ── Product selected ────────────────────────────────────────────────────
  const handleSelectProduct = async (p) => {
    setAddProduct(p);
    setAddSearch(p.name);
    setAddDropdownOpen(false);
    setAddQty('');

    const isMaterial = p.is_material === 1 || p.is_material === '1';
    if (isMaterial) {
      setAddPriceInput('');
      setMatColorsLoading(true);
      setMatColors([]); setMatColorSearch(''); setMatColorSelected(null);
      setMatSaleType('cut'); setMatRollCount('1'); setMatKgInput('');
      try {
        const colors = await getMaterialColors(p.id);
        setMatColors(colors);
        // Auto-select if only one color available
        if (colors.length === 1) {
          const c = colors[0];
          setMatColorSelected(c);
          setMatColorSearch(c.color);
          const variant = p.variants?.find(v => v.color === c.color);
          setAddPriceInput(String(variant?.price || p.price || ''));
        }
      } catch {
        setMatColors([]);
      } finally {
        setMatColorsLoading(false);
      }
    } else {
      // Load variants for piece items
      setAddVariants([]); setAddVariantColor(''); setAddVariantSize(''); setAddVariant(null);
      setAddVariantsLoading(true);
      try {
        const variants = await getVariants(p.id);
        setAddVariants(variants);
        // Auto-select if only one variant with no color/size
        if (variants.length === 1 && !variants[0].color && !variants[0].size) {
          setAddVariant(variants[0]);
          setAddPriceInput(String(variants[0].price || p.price || ''));
        } else {
          // Auto-select color if there's only one distinct color
          const colors = [...new Set(variants.map(v => v.color).filter(Boolean))];
          if (colors.length === 1) {
            setAddVariantColor(colors[0]);
            // price + variant auto-set via the useEffect watching addVariantColor
          } else {
            setAddPriceInput('');
          }
        }
      } catch {
        setAddVariants([]);
        setAddPriceInput(String(p.price || ''));
      } finally {
        setAddVariantsLoading(false);
      }
      setAddQty('1');
      setPieceBulkMode(false);
    }
  };

  // ── Color selected from dropdown ────────────────────────────────────────
  const handleSelectColor = (c) => {
    setMatColorSelected(c);
    setMatColorSearch(c.color);
    setMatColorOpen(false);
    setAddQty('');
    setMatKgInput('');
    // Pre-fill price from the variant for this color
    const variant = addProduct?.variants?.find(v => v.color === c.color);
    if (variant?.price) setAddPriceInput(String(variant.price));
  };

  // ── Sale type toggle ────────────────────────────────────────────────────
  const handleSaleTypeChange = (type) => {
    setMatSaleType(type);
    setAddQty('');
    setMatKgInput('');
    setMatRollCount('1');
    if (addProduct) {
      const isFleece = addProduct.name?.toLowerCase().includes('fleece');
      if (type === 'roll') {
        setAddPriceInput(String(addProduct.roll_price_per_meter || addProduct.price || ''));
      } else {
        setAddPriceInput(String(addProduct.cut_price_per_meter || addProduct.price || ''));
      }
    }
  };

  const isMaterialProduct = addProduct && (addProduct.is_material === 1 || addProduct.is_material === '1');
  const isFleece = isMaterialProduct && addProduct.name?.toLowerCase().includes('fleece');

  // Auto-apply quantity discount for piece items (e.g. Embroidery Thread 4+ @ 270)
  useEffect(() => {
    if (!addProduct || isMaterialProduct || pieceBulkMode) return;
    const qty = Number(addQty);
    if (!qty || qty <= 0) return;
    if (addProduct.discount_threshold && addProduct.discount_price && qty >= Number(addProduct.discount_threshold)) {
      setAddPriceInput(String(addProduct.discount_price));
    } else if (addProduct.discount_threshold && qty < Number(addProduct.discount_threshold)) {
      setAddPriceInput(String(addProduct.price));
    }
  }, [addQty]); // eslint-disable-line react-hooks/exhaustive-deps

  // Derived: colors and sizes available for piece variant selection
  const variantColors = [...new Set(addVariants.map(v => v.color).filter(Boolean))];
  const variantSizesForColor = addVariantColor
    ? [...new Set(addVariants.filter(v => v.color === addVariantColor).map(v => v.size).filter(Boolean))]
    : [];

  // Auto-select variant when color+size changes
  useEffect(() => {
    if (!addProduct || isMaterialProduct) return;
    const match = addVariants.find(v =>
      (v.color || '') === addVariantColor &&
      (v.size  || '') === addVariantSize
    );
    setAddVariant(match || null);
    if (match) setAddPriceInput(String(match.price));
  }, [addVariantColor, addVariantSize]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredProducts = products.filter((p) => {
    if (!addSearch.trim() || addProduct) return !addProduct;
    const q = addSearch.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku?.toLowerCase().includes(q) ||
      p.color?.toLowerCase().includes(q) ||
      p.category?.toLowerCase().includes(q)
    );
  });

  const filteredColors = matColors.filter(c =>
    !matColorSearch.trim() || c.color.toLowerCase().includes(matColorSearch.toLowerCase())
  );

  // ── Add item to cart ────────────────────────────────────────────────────
  const handleAddItem = () => {
    if (!addProduct) return;

    if (isMaterialProduct) {
      if (!matColorSelected) return;
      const meters = Number(addQty);
      if (!meters || meters <= 0) return;
      const price = Number(addPriceInput) || 0;
      const rollCount = matSaleType === 'roll' ? Math.max(1, parseInt(matRollCount) || 1) : 0;
      const saleMode = matSaleType === 'roll' ? `R${rollCount}` : 'meters';
      const key = cartKey(addProduct.id, matColorSelected.color, saleMode);

      setCart(prev => {
        const existing = prev.find(i => i.cartKey === key);
        if (existing) {
          return prev.map(i => i.cartKey === key
            ? { ...i, quantity: i.quantity + meters }
            : i
          );
        }
        return [...prev, {
          cartKey: key,
          product_id: addProduct.id,
          lot_id: null,
          name: addProduct.name,
          color: matColorSelected.color,
          quantity: meters,
          price,
          unit: 'm',
          location: 'shop',
          is_material: true,
          saleMode,
          maxQty: matColorSelected.total_remaining,
        }];
      });
    } else {
      const qty = Number(addQty);
      if (!qty || qty <= 0) return;
      if (!addVariant) return;
      const price = Number(addPriceInput) || addVariant.price || 0;
      const saleMode = 'unit';
      const key = `var-${addVariant.id}`;
      const unitDisplay = addVariant.unit || addProduct.unit || 'pcs';
      setCart(prev => {
        const existing = prev.find(i => i.cartKey === key);
        if (existing) {
          return prev.map(i => i.cartKey === key ? { ...i, quantity: i.quantity + qty } : i);
        }
        return [...prev, {
          cartKey: key,
          product_id: addProduct.id,
          variant_id: addVariant.id,
          lot_id: null,
          name: addProduct.name,
          color: addVariant.color || null,
          size: addVariant.size || null,
          quantity: qty,
          price,
          unit: unitDisplay,
          location: 'shop',
          is_material: false,
          saleMode,
          maxQty: addVariant.stock_quantity || null,
        }];
      });
    }

    resetAddRow();
    setShowAddRow(false);
  };

  const removeItem = (key) => setCart(prev => prev.filter(i => i.cartKey !== key));

  const saveEdit = (key) => {
    const qty   = Number(editQty);
    const price = Number(editPrice);
    const item  = cart.find(i => i.cartKey === key);
    if (qty <= 0) { removeItem(key); setEditingKey(null); return; }
    const clampedQty = item?.maxQty && qty > item.maxQty ? item.maxQty : qty;
    const newPrice   = price > 0 ? price : item?.price;
    setCart(prev => prev.map(i => i.cartKey === key ? { ...i, quantity: clampedQty, price: newPrice } : i));
    setEditingKey(null);
  };

  // ── Confirm payment & submit ────────────────────────────────────────────
  const handleConfirmPayment = async () => {
    if (cart.length === 0) return;
    setPaymentProcessing(true);
    setPaymentError('');
    try {
      const result = await createTransaction({
        items: cart.map(item => ({
          product_id:  item.product_id,
          variant_id:  item.variant_id || null,
          lot_id:      item.lot_id || null,
          quantity:    item.quantity,
          unit_price:  item.price,
          color:       item.color || null,
          size:        item.size  || null,
          location:    item.location || 'shop',
          sale_mode:   item.saleMode || 'unit',
          is_material: item.is_material ? 1 : 0,
        })),
        payment_method:    paymentMethod,
        payment_reference: paymentReference.trim() || null,
        status:            paymentStatus === 'paid' ? 'completed' : 'pending',
        customer_name:     customerName || null,
        performed_by:      currentUser?.username || 'cashier',
        subtotal, tax_amount: tax, total,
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
    setCart([]); setShowReceipt(false);
    setCompletedTransaction(null); setCustomerName('');
    loadProducts();
  };

  const canAddMaterial = isMaterialProduct && matColorSelected && Number(addQty) > 0;
  const canAddPiece    = !isMaterialProduct && addProduct && addVariant && Number(addQty) > 0;
  const canAdd = canAddMaterial || canAddPiece;

  // ── Open sale with a product pre-selected ──────────────────────────────
  const openSaleWithProduct = (p) => {
    setCart([]); setCustomerInput(''); setCustomerName(''); setNotes('');
    setVatEnabled(false); setEditingKey(null);
    loadProducts();
    resetAddRow();
    setShowSaleModal(true);
    setShowAddRow(true);
    handleSelectProduct(p);
  };

  // ── Group products by type for the tile grid ─────────────────────────
  const pieceProducts    = products.filter(p => !(p.is_material === 1 || p.is_material === '1'));
  const materialProducts = products.filter(p =>   p.is_material === 1 || p.is_material === '1');
  const tileGroups = [
    ...(pieceProducts.length    ? [{ label: 'Items',     items: pieceProducts    }] : []),
    ...(materialProducts.length ? [{ label: 'Materials', items: materialProducts }] : []),
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-neutral-50">

      {/* ── Top bar ── */}
      <div className="flex-shrink-0 flex items-center justify-between px-6 py-3 bg-white border-b border-neutral-200">
        <h1 className="font-heading font-bold text-lg text-neutral-800">Point of Sale</h1>
        <button
          onClick={openSaleModal}
          className="flex items-center gap-2 px-5 py-2 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 shadow-md transition-all text-sm"
        >
          <Plus className="w-4 h-4" /> New Sale
        </button>
      </div>

      {/* ── Product tile grid ── */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {products.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-neutral-400 gap-3">
            <Package className="w-12 h-12 opacity-20" />
            <p className="text-sm">No products in inventory yet. Add items first.</p>
          </div>
        ) : tileGroups.map(({ label, items }) => (
          <div key={label}>
            <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-widest mb-3">{label}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {items.map(p => {
                const isMat = p.is_material === 1 || p.is_material === '1';
                const variants = p.variants || [];
                const totalStock = variants.reduce((s, v) => s + (Number(v.stock_quantity) || 0), 0);
                const firstPrice = variants[0]?.price ?? 0;
                const isOut = !isMat && totalStock <= 0;
                const isLow = !isMat && !isOut && totalStock <= 10;
                const variantCount = variants.length;
                return (
                  <button
                    key={p.id}
                    onClick={() => openSaleWithProduct(p)}
                    className="bg-white rounded-xl border border-neutral-200 p-4 text-left hover:border-primary-400 hover:shadow-md transition-all group"
                  >
                    <div className="flex items-start justify-between mb-2.5">
                      <div className="w-8 h-8 rounded-lg bg-neutral-100 group-hover:bg-primary-50 flex items-center justify-center transition-colors">
                        {isMat
                          ? <Layers className="w-4 h-4 text-primary-400" />
                          : <Package className="w-4 h-4 text-neutral-400 group-hover:text-primary-500 transition-colors" />}
                      </div>
                      {isOut
                        ? <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-danger-500/10 text-danger-500">Out</span>
                        : isLow
                          ? <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600">Low</span>
                          : null}
                    </div>
                    <p className="text-sm font-semibold text-neutral-800 leading-tight line-clamp-2">{p.name}</p>
                    {variantCount > 1 && (
                      <p className="text-xs text-neutral-400 mt-0.5">{variantCount} variants</p>
                    )}
                    <p className="text-sm font-bold text-primary-600 mt-2">
                      {isMat
                        ? (variants.length > 0 ? `${formatCurrency(variants[0].price)}/m` : '—')
                        : (variantCount > 1 ? `from ${formatCurrency(Math.min(...variants.map(v => v.price)))}` : formatCurrency(firstPrice))
                      }
                    </p>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      {isMat ? 'Material' : `${totalStock} ${p.unit || 'pcs'}`}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* ── New Sale Modal ── */}
      {showSaleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">

            <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-100">
              <h2 className="font-heading font-bold text-xl text-neutral-900">New Sale</h2>
              <button onClick={closeSaleModal} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 transition-all">
                <X className="w-5 h-5" />
              </button>
            </div>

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
                    onChange={(e) => { setCustomerInput(e.target.value); setCustomerName(e.target.value); setCustomerDropdownOpen(true); }}
                    onFocus={() => setCustomerDropdownOpen(true)}
                    placeholder="Select or type customer name..."
                    autoComplete="off"
                    className="w-full px-4 py-2.5 pr-10 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 transition-all"
                  />
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none" />
                  {customerDropdownOpen && (() => {
                    const q = customerInput.trim().toLowerCase();
                    const filtered = customers.filter(c => !q || c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q)));
                    if (!filtered.length) return null;
                    return (
                      <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-neutral-200 rounded-xl shadow-lg max-h-40 overflow-y-auto">
                        {filtered.map(c => (
                          <li key={c.id}>
                            <button
                              type="button"
                              onMouseDown={(e) => { e.preventDefault(); setCustomerInput(c.name); setCustomerName(c.name); setCustomerDropdownOpen(false); }}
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
                <div className="border border-dashed border-neutral-300 rounded-xl">

                  {/* Add Item button */}
                  <button
                    onClick={() => { setShowAddRow(true); resetAddRow(); }}
                    className="w-full flex items-center gap-2 px-4 py-3 text-sm font-semibold text-primary-600 hover:bg-primary-50 transition-colors border-b border-dashed border-neutral-200"
                  >
                    <Plus className="w-4 h-4" /> Add Item
                  </button>

                  {/* ── Inline add row ── */}
                  {showAddRow && (
                    <div className="px-4 py-3 bg-primary-50/50 border-b border-dashed border-neutral-200 space-y-2.5">

                      {/* Product type search */}
                      <div className="relative" ref={addDropdownRef}>
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-400 pointer-events-none" />
                        <input
                          type="text"
                          value={addSearch}
                          onChange={(e) => {
                            const v = e.target.value;
                            resetAddRow();
                            setAddSearch(v);
                            setAddDropdownOpen(true);
                          }}
                          onFocus={() => setAddDropdownOpen(true)}
                          placeholder="Search product..."
                          autoFocus
                          autoComplete="off"
                          className="w-full pl-8 pr-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                        />
                        {addDropdownOpen && !addProduct && addSearch.trim() && (
                          <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-neutral-200 rounded-xl shadow-lg max-h-72 overflow-y-auto">
                            {filteredProducts.slice(0, 15).map(p => (
                              <li key={p.id}>
                                <button
                                  type="button"
                                  onMouseDown={(e) => { e.preventDefault(); handleSelectProduct(p); }}
                                  className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-primary-50 transition-colors"
                                >
                                  <div className="flex items-center gap-2">
                                    {(p.is_material === 1 || p.is_material === '1')
                                      ? <Layers className="w-3.5 h-3.5 text-primary-400 flex-shrink-0" />
                                      : <Package className="w-3.5 h-3.5 text-neutral-300 flex-shrink-0" />}
                                    <div>
                                      <p className="text-sm font-medium text-neutral-800">{p.name}</p>
                                      <p className="text-xs text-neutral-400">
                                        {(p.variants?.length || 0) > 1 ? `${p.variants.length} variants` : (p.is_material === 1 || p.is_material === '1') ? 'Material' : ''}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="text-right flex-shrink-0 ml-3">
                                    {!(p.is_material === 1 || p.is_material === '1') && p.variants?.length > 0 && (
                                      <p className="text-sm font-semibold text-primary-600">{formatCurrency(Math.min(...p.variants.map(v => v.price)))}</p>
                                    )}
                                    <p className="text-xs text-neutral-400">
                                      {(p.is_material === 1 || p.is_material === '1') ? 'Material' : `${(p.variants||[]).reduce((s,v)=>s+Number(v.stock_quantity||0),0)} ${p.unit || 'pcs'}`}
                                    </p>
                                  </div>
                                </button>
                              </li>
                            ))}
                            {filteredProducts.length === 0 && (
                              <li className="px-4 py-3 text-sm text-neutral-400">No products found</li>
                            )}
                          </ul>
                        )}
                      </div>

                      {/* ── Material section ── */}
                      {addProduct && isMaterialProduct && (
                        <div className="bg-white rounded-xl border border-neutral-200 p-3 space-y-2.5">

                          {/* Color searchable dropdown */}
                          <div>
                            <label className="text-xs font-semibold text-neutral-600 mb-1 block">Color *</label>
                            <div className="relative" ref={matColorRef}>
                              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-neutral-400 pointer-events-none" />
                              <input
                                type="text"
                                value={matColorSearch}
                                onChange={(e) => { setMatColorSearch(e.target.value); setMatColorSelected(null); setMatColorOpen(true); }}
                                onFocus={() => setMatColorOpen(true)}
                                placeholder={matColorsLoading ? 'Loading colors...' : 'Search color...'}
                                disabled={matColorsLoading}
                                autoComplete="off"
                                className="w-full pl-7 pr-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 disabled:opacity-50"
                              />
                              {matColorOpen && filteredColors.length > 0 && (
                                <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-neutral-200 rounded-xl shadow-lg max-h-40 overflow-y-auto">
                                  {filteredColors.map(c => (
                                    <li key={c.color}>
                                      <button
                                        type="button"
                                        onMouseDown={(e) => { e.preventDefault(); handleSelectColor(c); }}
                                        className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-primary-50 transition-colors"
                                      >
                                        <span className="text-sm font-medium text-neutral-800">{c.color}</span>
                                        <span className="text-xs text-neutral-400">{Number(c.total_remaining).toFixed(1)}m available</span>
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              )}
                              {matColorOpen && !matColorsLoading && filteredColors.length === 0 && matColorSearch.trim() && (
                                <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-neutral-200 rounded-xl shadow-lg px-3 py-3 text-sm text-neutral-400">
                                  No colors found. Add stock in Inventory first.
                                </div>
                              )}
                            </div>
                            {matColorSelected && (
                              <p className="text-xs text-secondary-600 font-medium mt-1">
                                {Number(matColorSelected.total_remaining).toFixed(1)}m available
                              </p>
                            )}
                          </div>

                          {/* Cut / Whole Roll toggle */}
                          <div className="flex gap-2">
                            {[['cut', 'Cut (meters)'], ['roll', 'Whole Roll']].map(([type, label]) => (
                              <button
                                key={type}
                                type="button"
                                onClick={() => handleSaleTypeChange(type)}
                                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                                  matSaleType === type
                                    ? 'bg-primary-600 text-white border-primary-600'
                                    : 'bg-white text-neutral-500 border-neutral-200 hover:border-neutral-300'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>

                          {/* Whole Roll: roll count + Fleece kg helper */}
                          {matSaleType === 'roll' && (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <label className="text-xs text-neutral-500 whitespace-nowrap">No. of rolls:</label>
                                <input
                                  type="number"
                                  min="1"
                                  step="1"
                                  value={matRollCount}
                                  onChange={e => setMatRollCount(e.target.value)}
                                  className="w-16 px-2 py-1.5 border border-neutral-200 rounded-lg text-sm text-center bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                                />
                                <span className="text-xs text-neutral-400">
                                  → receipt: <span className="font-semibold text-primary-600">R{matRollCount || 1}</span>
                                </span>
                              </div>
                              {isFleece && (
                                <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                                  <Scale className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.1"
                                    value={matKgInput}
                                    onChange={e => {
                                      const kg = e.target.value;
                                      setMatKgInput(kg);
                                      if (kg && !isNaN(Number(kg))) {
                                        setAddQty((Number(kg) * 1.62).toFixed(1));
                                      }
                                    }}
                                    placeholder="Weight (kg)"
                                    className="w-28 px-2 py-1 border border-amber-200 rounded-md text-xs bg-white focus:outline-none focus:ring-1 focus:ring-amber-400"
                                  />
                                  <span className="text-xs text-amber-600">kg → meters</span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Meters input + price */}
                          <div className="flex items-center gap-2 flex-wrap">
                            <input
                              type="number"
                              min="0.1"
                              step="0.1"
                              value={addQty}
                              onChange={e => setAddQty(e.target.value)}
                              placeholder="Meters"
                              onKeyDown={e => { if (e.key === 'Enter') handleAddItem(); }}
                              className="w-24 px-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                            />
                            <span className="text-xs text-neutral-400">m</span>
                            <span className="text-xs text-neutral-300">|</span>
                            <span className="text-xs text-neutral-500">Ksh/m</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={addPriceInput}
                              onChange={e => setAddPriceInput(e.target.value)}
                              placeholder="Price/m"
                              className="w-24 px-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                            />
                          </div>
                        </div>
                      )}

                      {/* ── Piece section ── */}
                      {addProduct && !isMaterialProduct && (
                        <div className="bg-white rounded-xl border border-neutral-200 p-3 space-y-2.5">
                          {addVariantsLoading && (
                            <p className="text-xs text-neutral-400 text-center py-1">Loading variants...</p>
                          )}

                          {/* Color searchable dropdown */}
                          {!addVariantsLoading && variantColors.length > 0 && (
                            <div ref={addColorRef}>
                              <p className="text-xs font-semibold text-neutral-600 mb-1">Colour *</p>
                              <div className="relative">
                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-neutral-400 pointer-events-none" />
                                <input
                                  type="text"
                                  value={addVariantColor ? addVariantColor : addColorSearch}
                                  onChange={e => {
                                    setAddColorSearch(e.target.value);
                                    setAddVariantColor('');
                                    setAddVariantSize('');
                                    setAddColorOpen(true);
                                  }}
                                  onFocus={() => setAddColorOpen(true)}
                                  placeholder="Search colour..."
                                  autoComplete="off"
                                  className="w-full pl-7 pr-7 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                                />
                                {addVariantColor && (
                                  <button
                                    type="button"
                                    onMouseDown={e => { e.preventDefault(); setAddVariantColor(''); setAddColorSearch(''); setAddVariantSize(''); setAddVariant(null); }}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-neutral-400 hover:text-neutral-700"
                                  ><X className="w-3.5 h-3.5" /></button>
                                )}
                                {addColorOpen && !addVariantColor && (
                                  <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-neutral-200 rounded-xl shadow-lg max-h-36 overflow-y-auto">
                                    {variantColors
                                      .filter(c => !addColorSearch.trim() || c.toLowerCase().includes(addColorSearch.toLowerCase()))
                                      .map(c => {
                                        const v = addVariants.find(x => x.color === c);
                                        return (
                                          <li key={c}>
                                            <button type="button"
                                              onMouseDown={e => { e.preventDefault(); setAddVariantColor(c); setAddColorSearch(''); setAddColorOpen(false); setAddVariantSize(''); }}
                                              className="w-full flex items-center justify-between px-3 py-2 text-left text-sm hover:bg-primary-50 transition-colors">
                                              <span className="font-medium text-neutral-800">{c}</span>
                                              {v && <span className="text-xs text-neutral-400">{v.stock_quantity} {v.unit || 'pcs'}</span>}
                                            </button>
                                          </li>
                                        );
                                      })}
                                  </ul>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Size picker */}
                          {!addVariantsLoading && variantSizesForColor.length > 0 && (
                            <div>
                              <p className="text-xs font-semibold text-neutral-600 mb-1">Size *</p>
                              <div className="flex flex-wrap gap-1.5">
                                {variantSizesForColor.map(s => (
                                  <button key={s} type="button"
                                    onClick={() => setAddVariantSize(s)}
                                    className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                                      addVariantSize === s
                                        ? 'bg-primary-600 text-white border-primary-600'
                                        : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300'
                                    }`}>{s}</button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Stock indicator */}
                          {addVariant && (
                            <p className="text-xs text-secondary-600 font-medium">
                              {addVariant.stock_quantity} {addVariant.unit || addProduct.unit || 'pcs'} in stock
                            </p>
                          )}

                          {/* Qty + price */}
                          {(addVariant || (variantColors.length === 0 && !addVariantsLoading)) && (
                            <div className="flex items-center gap-2 flex-wrap">
                              <input
                                type="number"
                                min={addProduct.unit === 'm' ? '0.1' : '1'}
                                step={addProduct.unit === 'm' ? '0.1' : '1'}
                                value={addQty}
                                onChange={e => setAddQty(e.target.value)}
                                placeholder={`Qty (${addVariant?.unit || addProduct.unit || 'pcs'})`}
                                onKeyDown={e => { if (e.key === 'Enter') handleAddItem(); }}
                                className="w-24 px-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                              />
                              <span className="text-xs text-neutral-400">{addVariant?.unit || addProduct.unit || 'pcs'}</span>
                              <span className="text-xs text-neutral-300">|</span>
                              <span className="text-xs text-neutral-500">Ksh</span>
                              <input
                                type="number" min="0" step="0.01"
                                value={addPriceInput}
                                onChange={e => setAddPriceInput(e.target.value)}
                                placeholder="Price"
                                className="w-24 px-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {/* Row actions */}
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => { setShowAddRow(false); resetAddRow(); }}
                          className="px-3 py-2 text-xs font-medium text-neutral-500 hover:bg-neutral-100 rounded-lg transition-all"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleAddItem}
                          disabled={!canAdd}
                          className="px-4 py-2 text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  )}

                  {/* ── Cart items ── */}
                  {cart.length === 0 && !showAddRow ? (
                    <div className="px-4 py-6 text-center text-neutral-400 text-sm">No items added yet</div>
                  ) : (
                    cart.map((item, idx) => (
                      <div key={item.cartKey} className="flex items-center gap-3 px-4 py-3 border-b border-neutral-100 last:border-b-0">
                        <div className="w-6 h-6 rounded-full bg-primary-100 text-primary-700 text-xs font-bold flex items-center justify-center flex-shrink-0">
                          {idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-semibold text-neutral-800">{item.name}</p>
                            {item.is_material && (
                              <span className="text-xs px-1.5 py-0.5 rounded bg-primary-50 text-primary-600 font-semibold">m</span>
                            )}
                            {item.saleMode === 'bulk' && (
                              <span className="text-xs px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-bold">
                                {item.bulk_label || 'Bulk'}
                              </span>
                            )}
                            {item.saleMode && item.saleMode !== 'unit' && item.saleMode !== 'meters' && item.saleMode !== 'bulk' && (
                              <span className="text-xs px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-bold">{item.saleMode}</span>
                            )}
                          </div>
                          {editingKey === item.cartKey ? (
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <input
                                type="number"
                                min={item.unit === 'm' ? '0.1' : '1'}
                                step={item.unit === 'm' ? '0.1' : '1'}
                                value={editQty}
                                onChange={e => setEditQty(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter') saveEdit(item.cartKey); if (e.key === 'Escape') setEditingKey(null); }}
                                autoFocus
                                className="px-2 py-0.5 border border-primary-400 rounded text-xs focus:outline-none focus:ring-1 focus:ring-primary-600"
                                style={{ width: '4.5rem' }}
                              />
                              <span className="text-xs text-neutral-400">{item.unit}</span>
                              <span className="text-xs text-neutral-300">|</span>
                              <span className="text-xs text-neutral-400">Ksh</span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={editPrice}
                                onChange={e => setEditPrice(e.target.value)}
                                className="px-2 py-0.5 border border-primary-400 rounded text-xs focus:outline-none focus:ring-1 focus:ring-primary-600"
                                style={{ width: '5rem' }}
                              />
                              <button onClick={() => saveEdit(item.cartKey)} className="text-xs text-primary-600 font-semibold">Save</button>
                              <button onClick={() => setEditingKey(null)} className="text-xs text-neutral-400">Cancel</button>
                            </div>
                          ) : (
                            <p className="text-xs text-neutral-400 mt-0.5">
                              {[item.color, item.size, `${item.quantity}${item.unit} × ${formatCurrency(item.price)}`].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                        <span className="text-sm font-semibold text-neutral-800 flex-shrink-0">
                          {formatCurrency(item.price * item.quantity)}
                        </span>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            onClick={() => { setEditingKey(item.cartKey); setEditQty(String(item.quantity)); setEditPrice(String(item.price)); }}
                            className="p-1.5 rounded-lg text-neutral-300 hover:text-primary-600 hover:bg-primary-50 transition-all"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => removeItem(item.cartKey)}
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
                        <span className="text-xs text-neutral-400">
                          {vatEnabled ? `VAT ${taxPct}% ON` : 'No VAT'}
                        </span>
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
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Optional notes..."
                  className="w-full px-4 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 transition-all"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-neutral-100">
              <button onClick={closeSaleModal} className="px-5 py-2.5 text-sm font-medium text-neutral-600 hover:text-neutral-800 transition-colors">
                Cancel
              </button>
              <button
                disabled={cart.length === 0}
                onClick={() => { setPaymentMethod('Cash'); setPaymentReference(''); setPaymentStatus('paid'); setPaymentError(''); setShowPayment(true); }}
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
                      <Icon className="w-4 h-4" /> {label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">
                  Reference # <span className="font-normal text-neutral-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={paymentReference}
                  onChange={e => setPaymentReference(e.target.value)}
                  placeholder={paymentMethod === 'Cash' ? 'Not required for cash' : 'M-Pesa code / Card ref...'}
                  className="w-full px-4 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 transition-all"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-600 mb-2 block">Payment Status</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { v: 'paid',    label: 'Paid',    Icon: CheckCircle, active: 'border-secondary-500 bg-secondary-50 text-secondary-700' },
                    { v: 'pending', label: 'Pending', Icon: Clock,       active: 'border-amber-400 bg-amber-50 text-amber-700' },
                  ].map(({ v, label, Icon, active }) => (
                    <button
                      key={v}
                      onClick={() => setPaymentStatus(v)}
                      className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border-2 text-xs font-semibold transition-all ${
                        paymentStatus === v ? active : 'border-neutral-200 text-neutral-500 hover:border-neutral-300'
                      }`}
                    >
                      <Icon className="w-4 h-4" /> {label}
                    </button>
                  ))}
                </div>
              </div>
              {paymentError && <div className="p-3 bg-danger-500/10 text-danger-500 text-sm rounded-lg">{paymentError}</div>}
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
                    paymentStatus === 'pending' ? 'bg-amber-500 hover:bg-amber-600' : 'bg-secondary-500 hover:bg-secondary-600'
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
