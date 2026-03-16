import React, { useState, useEffect } from 'react';
import {
  Plus, Edit2, Trash2, X, Check, AlertTriangle, Package,
  TrendingUp, TrendingDown, Download, ChevronDown, ArrowUpRight, ArrowDownRight,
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

const UNITS = [
  { value: 'pcs', label: 'Pieces (pcs)' },
  { value: 'm', label: 'Meters (m)' },
  { value: 'rolls', label: 'Rolls' },
  { value: 'spools', label: 'Spools' },
  { value: 'kg', label: 'Kilograms (kg)' },
  { value: 'yards', label: 'Yards' },
];

const IN_REASONS = ['Purchase', 'Return', 'Donation', 'Adjustment', 'Other'];
const OUT_REASONS = ['Damaged', 'Loss', 'Correction', 'Manual Sale', 'Other'];

const LOW_STOCK = 10;

const emptyForm = {
  name: '', sku: '', category: 'Sewing Thread', subcategory: '',
  color: '', size: '', price: '', stock_quantity: '', unit: 'pcs',
};

const MOVEMENT_LABELS = {
  sale:              { label: 'Sale',       color: 'text-danger-500',    bg: 'bg-danger-500/10',    Icon: TrendingDown },
  adjustment_add:    { label: 'Stock In',   color: 'text-secondary-500', bg: 'bg-secondary-500/10', Icon: TrendingUp   },
  adjustment_remove: { label: 'Stock Out',  color: 'text-amber-500',     bg: 'bg-amber-500/10',     Icon: TrendingDown },
  correction:        { label: 'Correction', color: 'text-primary-600',   bg: 'bg-primary-600/10',   Icon: Edit2        },
  initial:           { label: 'Initial',    color: 'text-neutral-500',   bg: 'bg-neutral-100',      Icon: Package      },
};

function movementMeta(type) {
  return MOVEMENT_LABELS[type] || { label: type, color: 'text-neutral-500', bg: 'bg-neutral-100', Icon: Package };
}

// Cascading dropdown helpers
function distinctNames(products) {
  return [...new Set(products.map(p => p.name))].sort();
}
function colorsForName(products, name) {
  return [...new Set(products.filter(p => p.name === name && p.color).map(p => p.color))].sort();
}
function sizesForNameColor(products, name, color) {
  return [...new Set(
    products.filter(p => p.name === name && p.color === color && p.size).map(p => p.size)
  )].sort();
}
function findProduct(products, name, color, size) {
  return products.find(p =>
    p.name === name &&
    (!color || p.color === color) &&
    (!size || p.size === size)
  ) || null;
}

export default function InventoryView({ currentUser }) {
  const isAdmin = currentUser?.role === 'admin';
  const [activeTab, setActiveTab] = useState('items');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Items tab filters
  const [filterItem, setFilterItem] = useState('');
  const [filterColor, setFilterColor] = useState('');
  const [filterSize, setFilterSize] = useState('');

  // Add/Edit product modal
  const [showModal, setShowModal] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  // Stock Management tab
  const [movements, setMovements] = useState([]);
  const [movementsLoading, setMovementsLoading] = useState(false);

  // Add Stock (In) form
  const [inItem, setInItem]     = useState('');
  const [inColor, setInColor]   = useState('');
  const [inSize, setInSize]     = useState('');
  const [inQty, setInQty]       = useState('');
  const [inReason, setInReason] = useState('Purchase');
  const [inSaving, setInSaving] = useState(false);
  const [inError, setInError]   = useState('');

  // Deduct Stock (Out) form
  const [outItem, setOutItem]     = useState('');
  const [outColor, setOutColor]   = useState('');
  const [outSize, setOutSize]     = useState('');
  const [outQty, setOutQty]       = useState('');
  const [outReason, setOutReason] = useState('Damaged');
  const [outSaving, setOutSaving] = useState(false);
  const [outError, setOutError]   = useState('');

  useEffect(() => { loadProducts(); }, []);
  useEffect(() => { if (activeTab === 'stock') loadMovements(); }, [activeTab]);

  const loadProducts = async () => {
    setLoading(true);
    try { setProducts(await getProducts()); }
    catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const loadMovements = async () => {
    setMovementsLoading(true);
    try { setMovements(await getStockMovements(null, 200)); }
    catch (e) { console.error(e); }
    finally { setMovementsLoading(false); }
  };

  // ── Items tab filtered list ──
  const itemNames   = distinctNames(products);
  const itemColors  = filterItem  ? colorsForName(products, filterItem)             : [];
  const itemSizes   = filterColor ? sizesForNameColor(products, filterItem, filterColor) : [];

  const filteredItems = products.filter(p => {
    if (filterItem  && p.name  !== filterItem)  return false;
    if (filterColor && p.color !== filterColor) return false;
    if (filterSize  && p.size  !== filterSize)  return false;
    return true;
  });

  // ── Cascading for In form ──
  const inColors = inItem  ? colorsForName(products, inItem)              : [];
  const inSizes  = inColor ? sizesForNameColor(products, inItem, inColor) : [];
  const inProduct = inItem ? findProduct(products, inItem, inColor, inSize) : null;

  // ── Cascading for Out form ──
  const outColors = outItem  ? colorsForName(products, outItem)               : [];
  const outSizes  = outColor ? sizesForNameColor(products, outItem, outColor) : [];
  const outProduct = outItem ? findProduct(products, outItem, outColor, outSize) : null;

  // ── Add to Inventory ──
  const handleStockIn = async () => {
    if (!inProduct) { setInError('Select a valid item'); return; }
    if (!inQty || Number(inQty) <= 0) { setInError('Enter a valid quantity'); return; }
    setInSaving(true); setInError('');
    try {
      await createStockMovement({
        product_id: inProduct.id,
        movement_type: 'adjustment_add',
        quantity_change: Number(inQty),
        reason: inReason,
        performed_by: currentUser?.username || 'admin',
      });
      setProducts(prev => prev.map(p =>
        p.id === inProduct.id ? { ...p, stock_quantity: p.stock_quantity + Number(inQty) } : p
      ));
      setInItem(''); setInColor(''); setInSize(''); setInQty(''); setInReason('Purchase');
      loadMovements();
    } catch (e) { setInError(e.response?.data?.error || 'Failed'); }
    finally { setInSaving(false); }
  };

  // ── Deduct from Inventory ──
  const handleStockOut = async () => {
    if (!outProduct) { setOutError('Select a valid item'); return; }
    if (!outQty || Number(outQty) <= 0) { setOutError('Enter a valid quantity'); return; }
    setOutSaving(true); setOutError('');
    try {
      await createStockMovement({
        product_id: outProduct.id,
        movement_type: 'adjustment_remove',
        quantity_change: -Number(outQty),
        reason: outReason,
        performed_by: currentUser?.username || 'admin',
      });
      setProducts(prev => prev.map(p =>
        p.id === outProduct.id
          ? { ...p, stock_quantity: Math.max(0, p.stock_quantity - Number(outQty)) }
          : p
      ));
      setOutItem(''); setOutColor(''); setOutSize(''); setOutQty(''); setOutReason('Damaged');
      loadMovements();
    } catch (e) { setOutError(e.response?.data?.error || 'Failed'); }
    finally { setOutSaving(false); }
  };

  // ── Product modal ──
  const openAdd = () => {
    setEditProduct(null); setForm(emptyForm); setFormError(''); setShowModal(true);
  };
  const openEdit = (p) => {
    setEditProduct(p);
    setForm({ name: p.name, sku: p.sku || '', category: p.category || 'Sewing Thread',
      subcategory: p.subcategory || '', color: p.color || '', size: p.size || '',
      price: p.price, stock_quantity: p.stock_quantity, unit: p.unit || 'pcs' });
    setFormError(''); setShowModal(true);
  };
  const handleSave = async () => {
    if (!form.name.trim() || form.price === '') { setFormError('Name and price are required'); return; }
    setSaving(true); setFormError('');
    try {
      const payload = { ...form, price: Number(form.price), stock_quantity: Number(form.stock_quantity) || 0 };
      if (editProduct) {
        const updated = await updateProduct(editProduct.id, payload);
        setProducts(prev => prev.map(p => p.id === editProduct.id ? updated : p));
      } else {
        const created = await createProduct(payload);
        setProducts(prev => [...prev, created]);
      }
      setShowModal(false);
    } catch (e) { setFormError(e.response?.data?.error || 'Failed to save'); }
    finally { setSaving(false); }
  };
  const handleDelete = async (id) => {
    try {
      await deleteProduct(id);
      setProducts(prev => prev.filter(p => p.id !== id));
      setDeleteConfirm(null);
    } catch (e) { console.error(e); }
  };

  // ── Export CSV ──
  const exportCSV = () => {
    const rows = [['Name','SKU','Category','Color','Size','Unit','Price','Stock']];
    products.forEach(p => rows.push([p.name, p.sku||'', p.category||'', p.color||'', p.size||'', p.unit||'pcs', p.price, p.stock_quantity]));
    const csv = rows.map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    a.download = 'inventory.csv';
    a.click();
  };

  const TABS = [
    { id: 'items',      label: 'Items' },
    { id: 'prices',     label: 'Prices' },
    { id: 'stock',      label: 'Stock Management' },
    { id: 'factory',    label: 'Factory Production' },
  ];

  return (
    <div className="flex flex-col h-full overflow-hidden bg-neutral-50">

      {/* ── Top bar ── */}
      <div className="flex-shrink-0 flex items-center justify-between px-6 py-3 bg-white border-b border-neutral-200">
        {/* Tabs */}
        <div className="flex items-center gap-1 bg-neutral-100 rounded-xl p-1">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === t.id
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 px-4 py-2 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 bg-white hover:bg-neutral-50 transition-all"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
          <button
            onClick={openAdd}
            className="flex items-center gap-1.5 px-4 py-2 bg-primary-600 text-white rounded-xl text-sm font-semibold hover:bg-primary-700 transition-all shadow-btn-primary"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </div>
      </div>

      {/* ── Tab content ── */}
      <div className="flex-1 overflow-hidden">

        {/* ══ ITEMS TAB ══ */}
        {activeTab === 'items' && (
          <div className="flex flex-col h-full overflow-hidden">
            {/* Filter row */}
            <div className="flex-shrink-0 mx-6 mt-4 mb-3 bg-white border border-neutral-200 rounded-xl p-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wide mb-1.5">Item</p>
                  <SelectBox
                    value={filterItem}
                    onChange={(v) => { setFilterItem(v); setFilterColor(''); setFilterSize(''); }}
                    options={itemNames}
                    placeholder="All Items"
                    allowAll
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wide mb-1.5">Color</p>
                  <SelectBox
                    value={filterColor}
                    onChange={(v) => { setFilterColor(v); setFilterSize(''); }}
                    options={itemColors}
                    placeholder={filterItem ? 'All Colors' : 'Select item first'}
                    disabled={!filterItem}
                    allowAll
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wide mb-1.5">Size</p>
                  <SelectBox
                    value={filterSize}
                    onChange={setFilterSize}
                    options={itemSizes}
                    placeholder={filterColor ? 'All Sizes' : 'Select color first'}
                    disabled={!filterColor || itemSizes.length === 0}
                    allowAll
                  />
                </div>
              </div>
            </div>

            {/* Products table */}
            <div className="flex-1 overflow-auto mx-6 mb-4 bg-white border border-neutral-200 rounded-xl">
              {loading ? (
                <div className="flex items-center justify-center h-full">
                  <div className="animate-spin w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full" />
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-neutral-400 py-16">
                  <Package className="w-14 h-14 mb-3 opacity-20" />
                  <p className="font-semibold text-neutral-500 text-base">No items found</p>
                  <p className="text-sm mt-1">Add your first inventory item to get started.</p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="border-b border-neutral-100 sticky top-0 bg-white z-10">
                    <tr>
                      <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Item</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Color</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Size</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Unit</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Stock</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Status</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-50">
                    {filteredItems.map(p => {
                      const isOut = p.stock_quantity <= 0;
                      const isLow = !isOut && p.stock_quantity <= LOW_STOCK;
                      return (
                        <tr key={p.id} className="hover:bg-neutral-50 transition-colors">
                          <td className="px-5 py-3 font-medium text-neutral-800">{p.name}</td>
                          <td className="px-4 py-3 text-neutral-500">{p.color || '—'}</td>
                          <td className="px-4 py-3 text-neutral-500">{p.size || '—'}</td>
                          <td className="px-4 py-3 text-neutral-400 text-xs font-medium">{p.unit || 'pcs'}</td>
                          <td className="px-4 py-3 text-right font-semibold">
                            <span className={isOut ? 'text-danger-500' : isLow ? 'text-amber-500' : 'text-neutral-700'}>
                              {p.stock_quantity}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {isOut ? (
                              <Badge color="danger" icon={<AlertTriangle className="w-3 h-3" />}>Out</Badge>
                            ) : isLow ? (
                              <Badge color="warning" icon={<AlertTriangle className="w-3 h-3" />}>Low</Badge>
                            ) : (
                              <Badge color="success" icon={<Check className="w-3 h-3" />}>OK</Badge>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-1">
                              <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg text-neutral-300 hover:text-primary-600 hover:bg-primary-50 transition-all" title="Edit">
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button onClick={() => setDeleteConfirm(p)} className="p-1.5 rounded-lg text-neutral-300 hover:text-danger-500 hover:bg-danger-500/10 transition-all" title="Delete">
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
        )}

        {/* ══ PRICES TAB ══ */}
        {activeTab === 'prices' && (
          <div className="flex flex-col h-full overflow-hidden">
            <div className="flex-1 overflow-auto mx-6 my-4 bg-white border border-neutral-200 rounded-xl">
              {loading ? (
                <div className="flex items-center justify-center h-full">
                  <div className="animate-spin w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full" />
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="border-b border-neutral-100 sticky top-0 bg-white z-10">
                    <tr>
                      <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Item</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Category</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Color</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Size</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Unit</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-50">
                    {products.map(p => (
                      <tr key={p.id} className="hover:bg-neutral-50 transition-colors">
                        <td className="px-5 py-3 font-medium text-neutral-800">{p.name}</td>
                        <td className="px-4 py-3 text-neutral-500 text-xs">{p.category}</td>
                        <td className="px-4 py-3 text-neutral-500">{p.color || '—'}</td>
                        <td className="px-4 py-3 text-neutral-500">{p.size || '—'}</td>
                        <td className="px-4 py-3 text-neutral-400 text-xs font-medium">{p.unit || 'pcs'}</td>
                        <td className="px-4 py-3 text-right font-semibold text-neutral-800">{formatCurrency(p.price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ══ STOCK MANAGEMENT TAB ══ */}
        {activeTab === 'stock' && (
          <div className="flex h-full overflow-hidden gap-0">
            {/* Left: forms */}
            <div className="w-80 flex-shrink-0 overflow-y-auto p-4 space-y-4 border-r border-neutral-200 bg-white">

              {/* Add Stock (In) */}
              <div className="border border-neutral-200 rounded-xl overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-3 bg-neutral-50 border-b border-neutral-200">
                  <ArrowDownRight className="w-4 h-4 text-secondary-500" />
                  <span className="text-sm font-bold text-neutral-700">Add Stock (In)</span>
                </div>
                <div className="p-4 space-y-3">
                  <Field label="Item">
                    <SelectBox
                      value={inItem}
                      onChange={(v) => { setInItem(v); setInColor(''); setInSize(''); }}
                      options={distinctNames(products)}
                      placeholder="Select item..."
                    />
                  </Field>
                  <Field label="Color">
                    <SelectBox
                      value={inColor}
                      onChange={(v) => { setInColor(v); setInSize(''); }}
                      options={inColors}
                      placeholder={inItem ? 'Select color...' : 'Select item first'}
                      disabled={!inItem || inColors.length === 0}
                    />
                  </Field>
                  <Field label="Size">
                    <SelectBox
                      value={inSize}
                      onChange={setInSize}
                      options={inSizes}
                      placeholder={inColor ? (inSizes.length ? 'Select size...' : 'No sizes') : 'Select color first'}
                      disabled={!inColor || inSizes.length === 0}
                    />
                  </Field>

                  {inProduct && (
                    <div className="px-3 py-2 bg-secondary-50 rounded-lg border border-secondary-100 text-xs text-secondary-700">
                      Current stock: <span className="font-bold">{inProduct.stock_quantity} {inProduct.unit || 'pcs'}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Quantity">
                      <input
                        type="number" min="0.01" step="0.01"
                        value={inQty}
                        onChange={(e) => setInQty(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                      />
                    </Field>
                    <Field label="Reason">
                      <select
                        value={inReason}
                        onChange={(e) => setInReason(e.target.value)}
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 bg-white"
                      >
                        {IN_REASONS.map(r => <option key={r}>{r}</option>)}
                      </select>
                    </Field>
                  </div>

                  {inError && <p className="text-xs text-danger-500">{inError}</p>}

                  <button
                    onClick={handleStockIn}
                    disabled={inSaving || !isAdmin}
                    className="w-full py-2.5 bg-secondary-500 text-white text-sm font-semibold rounded-xl hover:bg-secondary-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    {inSaving ? 'Adding...' : 'Add to Inventory'}
                  </button>
                  {!isAdmin && <p className="text-xs text-center text-neutral-400">Admin only</p>}
                </div>
              </div>

              {/* Deduct Stock (Out) */}
              <div className="border border-neutral-200 rounded-xl overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-3 bg-neutral-50 border-b border-neutral-200">
                  <ArrowUpRight className="w-4 h-4 text-danger-500" />
                  <span className="text-sm font-bold text-neutral-700">Deduct Stock (Out)</span>
                </div>
                <div className="p-4 space-y-3">
                  <Field label="Item">
                    <SelectBox
                      value={outItem}
                      onChange={(v) => { setOutItem(v); setOutColor(''); setOutSize(''); }}
                      options={distinctNames(products)}
                      placeholder="Select item..."
                    />
                  </Field>
                  <Field label="Color">
                    <SelectBox
                      value={outColor}
                      onChange={(v) => { setOutColor(v); setOutSize(''); }}
                      options={outColors}
                      placeholder={outItem ? 'Select color...' : 'Select item first'}
                      disabled={!outItem || outColors.length === 0}
                    />
                  </Field>
                  <Field label="Size">
                    <SelectBox
                      value={outSize}
                      onChange={setOutSize}
                      options={outSizes}
                      placeholder={outColor ? (outSizes.length ? 'Select size...' : 'No sizes') : 'Select color first'}
                      disabled={!outColor || outSizes.length === 0}
                    />
                  </Field>

                  {outProduct && (
                    <div className="px-3 py-2 bg-danger-50 rounded-lg border border-danger-100 text-xs text-danger-600">
                      Current stock: <span className="font-bold">{outProduct.stock_quantity} {outProduct.unit || 'pcs'}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Quantity">
                      <input
                        type="number" min="0.01" step="0.01"
                        value={outQty}
                        onChange={(e) => setOutQty(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                      />
                    </Field>
                    <Field label="Reason">
                      <select
                        value={outReason}
                        onChange={(e) => setOutReason(e.target.value)}
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 bg-white"
                      >
                        {OUT_REASONS.map(r => <option key={r}>{r}</option>)}
                      </select>
                    </Field>
                  </div>

                  {outError && <p className="text-xs text-danger-500">{outError}</p>}

                  <button
                    onClick={handleStockOut}
                    disabled={outSaving || !isAdmin}
                    className="w-full py-2.5 bg-danger-500 text-white text-sm font-semibold rounded-xl hover:bg-danger-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    {outSaving ? 'Deducting...' : 'Deduct from Inventory'}
                  </button>
                  {!isAdmin && <p className="text-xs text-center text-neutral-400">Admin only</p>}
                </div>
              </div>
            </div>

            {/* Right: Recent Stock Activity */}
            <div className="flex-1 flex flex-col overflow-hidden bg-white">
              <div className="flex-shrink-0 px-6 py-4 border-b border-neutral-100">
                <h3 className="font-heading font-bold text-base text-neutral-800">Recent Stock Activity</h3>
              </div>
              <div className="flex-1 overflow-auto">
                {movementsLoading ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="animate-spin w-7 h-7 border-2 border-primary-600 border-t-transparent rounded-full" />
                  </div>
                ) : movements.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-sm text-neutral-400">
                    No stock movements recorded yet.
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="border-b border-neutral-100 sticky top-0 bg-white z-10">
                      <tr>
                        <th className="text-left px-6 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Item & Variant</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Type</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Qty</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Date</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-50">
                      {movements.map(m => {
                        const meta = movementMeta(m.movement_type);
                        const Icon = meta.Icon;
                        const isPos = Number(m.quantity_change) > 0;
                        return (
                          <tr key={m.id} className="hover:bg-neutral-50 transition-colors">
                            <td className="px-6 py-3">
                              <p className="font-medium text-neutral-800">{m.product_name}</p>
                              {m.color && <p className="text-xs text-neutral-400">{m.color}</p>}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${meta.bg} ${meta.color}`}>
                                <Icon className="w-3 h-3" />
                                {meta.label}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-bold">
                              <span className={isPos ? 'text-secondary-500' : 'text-danger-500'}>
                                {isPos ? '+' : ''}{Number(m.quantity_change)}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs text-neutral-400 whitespace-nowrap">
                              {new Date(m.created_at).toLocaleString('en-KE', {
                                day: '2-digit', month: 'short', year: 'numeric',
                                hour: '2-digit', minute: '2-digit',
                              })}
                            </td>
                            <td className="px-4 py-3 text-xs text-neutral-500 max-w-[180px] truncate">
                              {m.reason || m.reference || '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ══ FACTORY PRODUCTION TAB ══ */}
        {activeTab === 'factory' && (
          <div className="flex flex-col items-center justify-center h-full text-neutral-400">
            <Package className="w-14 h-14 mb-3 opacity-20" />
            <p className="font-semibold text-neutral-500 text-base">Factory Production</p>
            <p className="text-sm mt-1">This module is coming soon.</p>
          </div>
        )}
      </div>

      {/* ── Add/Edit Product Modal ── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
              <h2 className="font-heading font-bold text-lg text-neutral-800">
                {editProduct ? 'Edit Item' : 'Add Item'}
              </h2>
              <button onClick={() => setShowModal(false)} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 transition-all">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <Field label="Product Name *">
                <input type="text" value={form.name} onChange={e => setForm({...form, name: e.target.value})}
                  className="input-field" placeholder="e.g. Derrick Material" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="SKU">
                  <input type="text" value={form.sku} onChange={e => setForm({...form, sku: e.target.value})}
                    className="input-field" placeholder="DM-GRN-001" />
                </Field>
                <Field label="Category">
                  <select value={form.category} onChange={e => setForm({...form, category: e.target.value})} className="input-field">
                    {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Color">
                  <input type="text" value={form.color} onChange={e => setForm({...form, color: e.target.value})}
                    className="input-field" placeholder="e.g. Green" />
                </Field>
                <Field label="Size">
                  <input type="text" value={form.size} onChange={e => setForm({...form, size: e.target.value})}
                    className="input-field" placeholder="e.g. 50m, L, XL" />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Price (Ksh) *">
                  <input type="number" min="0" step="0.01" value={form.price}
                    onChange={e => setForm({...form, price: e.target.value})}
                    className="input-field" placeholder="0.00" />
                </Field>
                <Field label="Unit">
                  <select value={form.unit} onChange={e => setForm({...form, unit: e.target.value})} className="input-field">
                    {UNITS.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
                  </select>
                </Field>
              </div>
              {!editProduct && (
                <Field label="Initial Stock Quantity">
                  <input type="number" min="0" value={form.stock_quantity}
                    onChange={e => setForm({...form, stock_quantity: e.target.value})}
                    className="input-field" placeholder="0" />
                </Field>
              )}
              {formError && <div className="p-3 bg-danger-500/10 text-danger-500 text-sm rounded-lg">{formError}</div>}
              <div className="flex gap-2 pt-1">
                <button onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all">
                  Cancel
                </button>
                <button onClick={handleSave} disabled={saving}
                  className="flex-1 py-2.5 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 disabled:opacity-60 transition-all shadow-btn-primary">
                  {saving ? 'Saving...' : editProduct ? 'Save Changes' : 'Add Item'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirm ── */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-danger-500/10 flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-danger-500" />
              </div>
              <div>
                <h3 className="font-heading font-bold text-neutral-800">Delete Item</h3>
                <p className="text-sm text-neutral-500 mt-0.5">This cannot be undone.</p>
              </div>
            </div>
            <p className="text-sm text-neutral-600 mb-5">
              Delete <span className="font-semibold">{deleteConfirm.name}</span>?
            </p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteConfirm(null)}
                className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all">
                Cancel
              </button>
              <button onClick={() => handleDelete(deleteConfirm.id)}
                className="flex-1 py-2.5 bg-danger-500 text-white font-semibold rounded-xl hover:bg-danger-600 transition-all">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Shared sub-components ──

function SelectBox({ value, onChange, options, placeholder, disabled, allowAll }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={`w-full appearance-none px-3 py-2 pr-8 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 bg-white transition-all ${
          disabled ? 'text-neutral-300 cursor-not-allowed bg-neutral-50' : 'text-neutral-700 cursor-pointer'
        }`}
      >
        <option value="">{placeholder}</option>
        {allowAll && value && <option value="">— Clear —</option>}
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none" />
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">{label}</label>
      {children}
    </div>
  );
}

function Badge({ color, icon, children }) {
  const colors = {
    danger:  'bg-danger-500/10 text-danger-500',
    warning: 'bg-amber-500/10 text-amber-500',
    success: 'bg-secondary-500/10 text-secondary-500',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${colors[color]}`}>
      {icon}{children}
    </span>
  );
}
