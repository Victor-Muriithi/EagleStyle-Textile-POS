import React, { useState, useEffect, useRef } from 'react';
import {
  Plus, Edit2, Trash2, X, Check, AlertTriangle, Package,
  TrendingUp, TrendingDown, Download, ArrowUpRight, ArrowDownRight,
  Search, ChevronDown, Layers, RefreshCw,
} from 'lucide-react';
import VariantHistory from './StockHistory';
import {
  getProducts, createProduct, updateProduct, deleteProduct,
  getVariants, createVariant, updateVariant, deleteVariant, addVariantStock,
  getStockMovements, createMaterialLot, getMaterialLots,
  removeVariantStock, deductMaterialLot, getStockActivity,
} from '../utils/api';
import { formatCurrency } from '../utils/formatter';

const UNITS = ['pcs', 'm', 'roll', 'spools', 'kg', 'yards'];
const LOW_STOCK = 10;

const MOVEMENT_LABELS = {
  sale:              { label: 'Sale',      color: 'text-danger-500',    bg: 'bg-danger-500/10',    Icon: TrendingDown },
  adjustment_add:    { label: 'Stock In',  color: 'text-secondary-500', bg: 'bg-secondary-500/10', Icon: TrendingUp   },
  adjustment_remove: { label: 'Stock Out', color: 'text-amber-500',     bg: 'bg-amber-500/10',     Icon: TrendingDown },
  correction:        { label: 'Correction',color: 'text-primary-600',   bg: 'bg-primary-600/10',   Icon: Edit2        },
  initial:           { label: 'Initial',   color: 'text-neutral-500',   bg: 'bg-neutral-100',      Icon: Package      },
};
const movementMeta = (t) => MOVEMENT_LABELS[t] || { label: t, color: 'text-neutral-500', bg: 'bg-neutral-100', Icon: Package };

// ── helpers ──────────────────────────────────────────────────────────────────
const distinctNames    = (products) => [...new Set(products.map(p => p.name).filter(Boolean))].sort();
const distinctColors   = (products) => [...new Set(products.flatMap(p => (p.variants || []).map(v => v.color)).filter(Boolean))].sort();
const variantLabel     = (v) => [v.color, v.size].filter(Boolean).join(' / ') || 'Default';

export default function InventoryView({ currentUser }) {
  const isAdmin = currentUser?.role === 'admin';
  const [activeTab, setActiveTab]   = useState('items');
  const [products, setProducts]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [movements, setMovements]   = useState([]);
  const [movementsLoading, setMovementsLoading] = useState(false);

  // Add Item modal
  const [showAddItem,    setShowAddItem]    = useState(false);
  const [aiName,         setAiName]         = useState('');
  const [aiColor,        setAiColor]        = useState('');
  const [aiColorCode,    setAiColorCode]    = useState('');
  const [aiSize,         setAiSize]         = useState('');
  const [aiPrice,        setAiPrice]        = useState('');
  const [aiUnit,         setAiUnit]         = useState('pcs');
  const [aiStock,        setAiStock]        = useState('');
  const [aiError,        setAiError]        = useState('');
  const [aiSaving,       setAiSaving]       = useState(false);
  const [aiIsMaterial,   setAiIsMaterial]   = useState(false);
  // Material rolls for Add Item
  const [aiRolls,        setAiRolls]        = useState([{ kg: '', meters: '' }]);

  // Add Stock modal
  const [showAddStock, setShowAddStock]   = useState(false);
  const [asProduct, setAsProduct]         = useState(null);
  const [asVariant, setAsVariant]         = useState(null);
  const [asQty,     setAsQty]             = useState('');
  const [asReason,  setAsReason]          = useState('Purchase');
  const [asError,   setAsError]           = useState('');
  const [asSaving,  setAsSaving]          = useState(false);
  // Material lot fields — multi-roll batch
  const [asColor,     setAsColor]         = useState('');
  const [asColorCode, setAsColorCode]     = useState('');
  const [asRolls,     setAsRolls]         = useState([{ kg: '', meters: '' }]);
  const FLEECE_RATIO = 1.62; // kg → meters

  const updateRoll = (idx, field, val) => {
    setAsRolls(prev => {
      const next = prev.map((r, i) => i === idx ? { ...r, [field]: val } : r);
      // For Fleece: auto-calc meters from kg
      if (field === 'kg' && val && Number(val) > 0) {
        next[idx].meters = String(Math.round(Number(val) * FLEECE_RATIO * 10) / 10);
      }
      return next;
    });
  };

  const addRoll = () => setAsRolls(prev => [...prev, { kg: '', meters: '' }]);
  const removeRoll = (idx) => setAsRolls(prev => prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev);
  const resetAsRolls = () => { setAsColor(''); setAsColorCode(''); setAsRolls([{ kg: '', meters: '' }]); };

  // Stock Adjustment Modal (per-variant add/remove)
  const [showAdjModal,  setShowAdjModal]  = useState(false);
  const [adjProduct,    setAdjProduct]    = useState(null);
  const [adjVariant,    setAdjVariant]    = useState(null);
  const [adjMode,       setAdjMode]       = useState('add'); // 'add' | 'remove'
  const [adjRolls,      setAdjRolls]      = useState([{ kg: '', meters: '' }]);
  const [adjQty,        setAdjQty]        = useState('');
  const [adjRemoveM,    setAdjRemoveM]    = useState('');
  const [adjReason,     setAdjReason]     = useState('');
  const [adjError,      setAdjError]      = useState('');
  const [adjSaving,     setAdjSaving]     = useState(false);

  const openAdjModal = (product, variant, mode = 'add') => {
    setAdjProduct(product);
    setAdjVariant(variant);
    setAdjMode(mode);
    setAdjRolls([{ kg: '', meters: '' }]);
    setAdjQty('');
    setAdjRemoveM('');
    setAdjReason('');
    setAdjError('');
    setShowAdjModal(true);
  };

  const updateAdjRoll = (idx, field, val) => {
    setAdjRolls(prev => {
      const next = prev.map((r, i) => i === idx ? { ...r, [field]: val } : r);
      if (field === 'kg' && val && Number(val) > 0) {
        next[idx].meters = String(Math.round(Number(val) * FLEECE_RATIO * 10) / 10);
      }
      return next;
    });
  };

  const handleAdjSubmit = async () => {
    const isMat = adjProduct?.is_material === 1;
    setAdjSaving(true); setAdjError('');
    try {
      if (adjMode === 'add') {
        if (isMat) {
          const validRolls = adjRolls.filter(r => Number(r.meters) > 0);
          if (!validRolls.length) { setAdjError('Enter meters for at least one roll'); setAdjSaving(false); return; }
          const pricePerMeter = adjVariant?.price || 0;
          for (const roll of validRolls) {
            await createMaterialLot({
              product_id: adjProduct.id,
              color: adjVariant.color,
              length_meters: Number(roll.meters),
              price_per_meter: pricePerMeter,
              location: 'shop',
              ...(roll.kg && Number(roll.kg) > 0 ? { kg_weight: Number(roll.kg) } : {}),
            });
          }
          getMaterialLots({ product_id: adjProduct.id, status: 'active' }).then(lots => {
            const colorTotals = {};
            for (const lot of lots) colorTotals[lot.color] = (colorTotals[lot.color] || 0) + lot.remaining_meters;
            setMaterialLotsCache(prev => ({ ...prev, [adjProduct.id]: colorTotals }));
          }).catch(() => {});
        } else {
          if (!adjQty || Number(adjQty) <= 0) { setAdjError('Enter a valid quantity'); setAdjSaving(false); return; }
          await addVariantStock(adjVariant.id, Number(adjQty), adjReason || 'Purchase', currentUser?.username || 'admin');
        }
      } else {
        // remove mode
        if (isMat) {
          if (!adjRemoveM || Number(adjRemoveM) <= 0) { setAdjError('Enter meters to remove'); setAdjSaving(false); return; }
          await deductMaterialLot(adjProduct.id, adjVariant.color, Number(adjRemoveM), adjReason || 'Damage/Loss');
          // Refresh lots cache
          getMaterialLots({ product_id: adjProduct.id, status: 'active' }).then(lots => {
            const colorTotals = {};
            for (const lot of lots) colorTotals[lot.color] = (colorTotals[lot.color] || 0) + lot.remaining_meters;
            setMaterialLotsCache(prev => ({ ...prev, [adjProduct.id]: colorTotals }));
          }).catch(() => {});
        } else {
          if (!adjQty || Number(adjQty) <= 0) { setAdjError('Enter a valid quantity'); setAdjSaving(false); return; }
          await removeVariantStock(adjVariant.id, Number(adjQty), adjReason || 'Damage/Loss', currentUser?.username || 'admin');
        }
      }
      setShowAdjModal(false);
      loadProducts();
    } catch (e) {
      setAdjError(e.response?.data?.error || 'Failed to adjust stock');
    } finally { setAdjSaving(false); }
  };

  // Add Item roll helpers
  const updateAiRoll = (idx, field, val) => {
    setAiRolls(prev => {
      const next = prev.map((r, i) => i === idx ? { ...r, [field]: val } : r);
      if (field === 'kg' && val && Number(val) > 0) {
        const isFl = aiName.toLowerCase().includes('fleece material');
        if (isFl) next[idx].meters = String(Math.round(Number(val) * FLEECE_RATIO * 10) / 10);
      }
      return next;
    });
  };
  const addAiRoll = () => setAiRolls(prev => [...prev, { kg: '', meters: '' }]);
  const removeAiRoll = (idx) => setAiRolls(prev => prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev);

  // Edit variant modal
  const [editVariant,  setEditVariant]    = useState(null);
  const [evPrice,      setEvPrice]        = useState('');
  const [evColor,      setEvColor]        = useState('');
  const [evColorCode,  setEvColorCode]    = useState('');
  const [evSize,       setEvSize]         = useState('');
  const [evError,      setEvError]        = useState('');
  const [evSaving,     setEvSaving]       = useState(false);

  // Delete confirm
  const [deleteConfirm, setDeleteConfirm] = useState(null); // { type: 'product'|'variant', item }
  const [expandedProducts, setExpandedProducts] = useState(new Set());
  const [materialLotsCache, setMaterialLotsCache] = useState({}); // { [productId]: { [color]: totalMeters } }

  const toggleExpand = (id) => {
    setExpandedProducts(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
    // Load material lots when expanding a material product
    const p = products.find(x => x.id === id);
    if (p?.is_material && !materialLotsCache[id]) {
      getMaterialLots({ product_id: id, status: 'active' }).then(lots => {
        const colorTotals = {};
        for (const lot of lots) {
          colorTotals[lot.color] = (colorTotals[lot.color] || 0) + lot.remaining_meters;
        }
        setMaterialLotsCache(prev => ({ ...prev, [id]: colorTotals }));
      }).catch(() => {});
    }
  };

  // Activity filters
  const [actSearch,     setActSearch]     = useState('');
  const [actFilterType, setActFilterType] = useState('');
  const [actFilterFrom, setActFilterFrom] = useState('');
  const [actFilterTo,   setActFilterTo]   = useState('');

  // ── Stock Activity — Add Entry form ──────────────────────────────────────
  const [saDate,      setSaDate]      = useState(() => new Date().toISOString().slice(0, 10));
  const [saProduct,   setSaProduct]   = useState(null);   // product object
  const [saColor,     setSaColor]     = useState('');
  const [saSize,      setSaSize]      = useState('');
  const [saQty,       setSaQty]       = useState('');
  const [saKg,        setSaKg]        = useState('');     // for Fleece kg input
  const [saNotes,     setSaNotes]     = useState('');
  const [saRolls,     setSaRolls]     = useState([{ kg:'', meters:'' }]);
  const [saError,     setSaError]     = useState('');
  const [saSaving,    setSaSaving]    = useState(false);
  const FLEECE_KG_RATIO = 1.62;

  const saIsMaterial = saProduct?.is_material === 1;
  const saIsFleece   = saProduct?.name?.toLowerCase().includes('fleece');

  const updateSaRoll = (i, field, val) => {
    setSaRolls(prev => prev.map((r, idx) => {
      if (idx !== i) return r;
      const next = { ...r, [field]: val };
      if (field === 'kg' && saIsFleece && Number(val) > 0)
        next.meters = String(Math.round(Number(val) * FLEECE_KG_RATIO * 10) / 10);
      return next;
    }));
  };

  const handleSaSubmit = async () => {
    setSaError('');
    if (!saDate)    { setSaError('Pick a date'); return; }
    if (!saProduct) { setSaError('Select a product'); return; }

    setSaSaving(true);
    try {
      if (saIsMaterial) {
        // Each roll = one material lot
        const validRolls = saRolls.filter(r => Number(r.meters) > 0 || (saIsFleece && Number(r.kg) > 0));
        if (!validRolls.length) { setSaError('Enter at least one roll'); setSaSaving(false); return; }
        const pricePerMeter = saProduct.variants?.find(v => v.color === saColor)?.price || 0;
        for (const roll of validRolls) {
          const meters = Number(roll.meters) > 0
            ? Number(roll.meters)
            : Math.round(Number(roll.kg) * FLEECE_KG_RATIO * 10) / 10;
          await createMaterialLot({
            product_id: saProduct.id,
            color: saColor,
            length_meters: meters,
            price_per_meter: pricePerMeter,
            location: 'shop',
            lot_date: saDate,
            notes: saNotes || null,
            ...(roll.kg && Number(roll.kg) > 0 ? { kg_weight: Number(roll.kg) } : {}),
          });
        }
      } else {
        // Piece good — find matching variant or first variant
        const variant = saProduct.variants?.find(v =>
          (!saColor || v.color === saColor) && (!saSize || v.size === saSize)
        ) || saProduct.variants?.[0];
        if (!variant) { setSaError('No variant found for this product — add it in Inventory first'); setSaSaving(false); return; }
        if (!saQty || Number(saQty) <= 0) { setSaError('Enter a quantity'); setSaSaving(false); return; }
        await addVariantStock(variant.id, Number(saQty), saNotes || 'Stock In', 'admin', saDate);
      }

      // Refresh activity log + products (silent, no spinner)
      loadProducts();
      loadMovements();
      // Reset form (keep date and product for quick multi-entry)
      setSaColor(''); setSaSize(''); setSaQty(''); setSaKg(''); setSaNotes('');
      setSaRolls([{ kg: '', meters: '' }]);
    } catch (e) {
      setSaError(e.response?.data?.error || 'Failed to save stock entry');
    } finally { setSaSaving(false); }
  };

  useEffect(() => {
    // Show spinner only on initial mount
    loadProducts().finally(() => setLoading(false));
  }, []);
  useEffect(() => { if (activeTab === 'activity') loadMovements(); }, [activeTab]);

  // Silent refresh — never touches the loading spinner so the page doesn't flash
  const loadProducts = async () => {
    try { setProducts(await getProducts()); }
    catch (e) { console.error(e); }
  };

  const loadMovements = async () => {
    setMovementsLoading(true);
    try { setMovements(await getStockActivity({ limit: 500 })); }
    catch (e) { console.error(e); }
    finally { setMovementsLoading(false); }
  };

  // ── Add Item ──────────────────────────────────────────────────────────────
  const handleAddItem = async () => {
    if (!aiName.trim()) { setAiError('Item name is required'); return; }
    if (!aiPrice || Number(aiPrice) < 0) { setAiError('Price is required'); return; }
    setAiSaving(true); setAiError('');
    try {
      let product = products.find(p => p.name.toLowerCase() === aiName.trim().toLowerCase());
      if (!product) {
        product = await createProduct({ name: aiName.trim(), unit: aiIsMaterial ? 'm' : aiUnit, is_material: aiIsMaterial ? 1 : 0 });
      }
      // Create variant — always with stock=0; use add-stock to set initial qty so it appears in Stock Activity
      const newVariant = await createVariant({
        product_id: product.id,
        color: aiColor.trim(),
        color_code: aiColorCode.trim() || undefined,
        size: aiSize.trim(),
        price: Number(aiPrice),
        stock_quantity: 0,
        unit: aiIsMaterial ? 'm' : aiUnit,
      });
      // Log initial piece-good stock as a stock addition
      if (!aiIsMaterial && Number(aiStock) > 0 && newVariant?.id) {
        await addVariantStock(newVariant.id, Number(aiStock), 'Initial stock', currentUser?.username || 'admin');
      }
      // For materials: create a lot for each roll with meters > 0
      if (aiIsMaterial) {
        const validRolls = aiRolls.filter(r => Number(r.meters) > 0);
        for (const roll of validRolls) {
          await createMaterialLot({
            product_id: product.id,
            color: aiColor.trim(),
            length_meters: Number(roll.meters),
            price_per_meter: Number(aiPrice),
            location: 'shop',
            ...(roll.kg && Number(roll.kg) > 0 ? { kg_weight: Number(roll.kg) } : {}),
          });
        }
      }
      setShowAddItem(false);
      resetAddItem();
      loadProducts();
    } catch (e) {
      setAiError(e.response?.data?.error || 'Failed to add item');
    } finally { setAiSaving(false); }
  };

  const resetAddItem = () => {
    setAiName(''); setAiColor(''); setAiColorCode(''); setAiSize(''); setAiPrice('');
    setAiUnit('pcs'); setAiStock(''); setAiError(''); setAiIsMaterial(false);
    setAiRolls([{ kg: '', meters: '' }]);
  };

  // ── Add Stock ─────────────────────────────────────────────────────────────
  const isMaterialProduct = asProduct?.is_material === 1;
  const isFleece = isMaterialProduct && asProduct?.name?.toLowerCase().includes('fleece material');

  const handleAddStock = async () => {
    if (isMaterialProduct) {
      if (!asColor) { setAsError('Select a color'); return; }
      const validRolls = asRolls.filter(r => Number(r.meters) > 0);
      if (validRolls.length === 0) { setAsError('Enter meters for at least one roll'); return; }
      setAsSaving(true); setAsError('');
      try {
        const pricePerMeter = asProduct.variants?.find(v => v.color === asColor)?.price || 0;
        for (const roll of validRolls) {
          const payload = {
            product_id: asProduct.id,
            color: asColor,
            length_meters: Number(roll.meters),
            price_per_meter: pricePerMeter,
            location: 'shop',
          };
          if (asColorCode.trim()) payload.color_code = asColorCode.trim();
          if (roll.kg && Number(roll.kg) > 0) payload.kg_weight = Number(roll.kg);
          await createMaterialLot(payload);
        }
        setShowAddStock(false);
        setAsProduct(null); resetAsRolls(); setAsError('');
        loadProducts();
        getMaterialLots({ product_id: asProduct.id, status: 'active' }).then(lots => {
          const colorTotals = {};
          for (const lot of lots) colorTotals[lot.color] = (colorTotals[lot.color] || 0) + lot.remaining_meters;
          setMaterialLotsCache(prev => ({ ...prev, [asProduct.id]: colorTotals }));
        }).catch(() => {});
      } catch (e) {
        setAsError(e.response?.data?.error || 'Failed to add rolls');
      } finally { setAsSaving(false); }
    } else {
      if (!asVariant) { setAsError('Select an item variant'); return; }
      if (!asQty || Number(asQty) <= 0) { setAsError('Enter a valid quantity'); return; }
      setAsSaving(true); setAsError('');
      try {
        await addVariantStock(asVariant.id, Number(asQty), asReason, currentUser?.username || 'admin');
        setShowAddStock(false);
        setAsProduct(null); setAsVariant(null); setAsQty(''); setAsReason('Purchase');
        loadProducts();
      } catch (e) {
        setAsError(e.response?.data?.error || 'Failed to add stock');
      } finally { setAsSaving(false); }
    }
  };

  // ── Edit Variant ──────────────────────────────────────────────────────────
  const openEditVariant = (v) => {
    setEditVariant(v);
    setEvPrice(String(v.price));
    setEvColor(v.color);
    setEvColorCode(v.color_code || '');
    setEvSize(v.size);
    setEvError('');
  };

  const handleEditVariant = async () => {
    if (!evPrice || Number(evPrice) < 0) { setEvError('Price is required'); return; }
    setEvSaving(true); setEvError('');
    try {
      await updateVariant(editVariant.id, {
        color: evColor,
        color_code: evColorCode || undefined,
        size: evSize,
        price: Number(evPrice),
      });
      setEditVariant(null);
      loadProducts();
    } catch (e) {
      setEvError(e.response?.data?.error || 'Failed to save');
    } finally { setEvSaving(false); }
  };

  // ── Delete ────────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      if (deleteConfirm.type === 'product') {
        await deleteProduct(deleteConfirm.item.id);
      } else {
        await deleteVariant(deleteConfirm.item.id);
      }
      loadProducts();
    } catch (e) { console.error(e); }
    setDeleteConfirm(null);
  };

  // ── Export CSV ────────────────────────────────────────────────────────────
  const exportCSV = () => {
    const rows = [['Item', 'Color', 'Size', 'Price', 'Stock', 'Unit']];
    for (const p of products) {
      for (const v of (p.variants || [])) {
        rows.push([p.name, v.color, v.size, v.price, v.stock_quantity, v.unit || p.unit]);
      }
    }
    const csv = rows.map(r => r.map(x => `"${x}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    a.download = 'inventory.csv';
    a.click();
  };

  // ── Derived: variants for add-stock selector ──────────────────────────────
  const asVariants = asProduct?.variants || [];

  return (
    <div className="flex flex-col h-full overflow-hidden bg-neutral-50">

      {/* ── Top bar ── */}
      <div className="flex-shrink-0 flex items-center justify-between px-6 py-3 bg-white border-b border-neutral-200">
        <div className="flex items-center gap-1 bg-neutral-100 rounded-xl p-1">
          {[['items','Items'],['activity','Stock Activity']].map(([id, label]) => (
            <button key={id} onClick={() => setActiveTab(id)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === id ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500 hover:text-neutral-700'
              }`}>{label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportCSV}
            className="flex items-center gap-1.5 px-4 py-2 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 bg-white hover:bg-neutral-50 transition-all">
            <Download className="w-4 h-4" /> Export
          </button>
          {isAdmin && (
            <>
              <button onClick={() => { setShowAddStock(true); setAsProduct(null); resetAsRolls(); setAsVariant(null); setAsQty(''); setAsReason('Purchase'); setAsError(''); }}
                className="flex items-center gap-1.5 px-4 py-2 border border-secondary-500 text-secondary-600 rounded-xl text-sm font-semibold bg-white hover:bg-secondary-50 transition-all">
                <ArrowDownRight className="w-4 h-4" /> Add Stock
              </button>
              <button onClick={() => { resetAddItem(); setShowAddItem(true); }}
                className="flex items-center gap-1.5 px-4 py-2 bg-primary-600 text-white rounded-xl text-sm font-semibold hover:bg-primary-700 transition-all shadow-btn-primary">
                <Plus className="w-4 h-4" /> Add Item
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── Tab: Items ── */}
      {activeTab === 'items' && (
        <div className="flex-1 overflow-auto mx-6 my-4 bg-white border border-neutral-200 rounded-xl">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full" />
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-neutral-400 py-20">
              <Package className="w-14 h-14 mb-3 opacity-20" />
              <p className="font-semibold text-neutral-500">No items yet</p>
              <p className="text-sm mt-1">Use "Add Item" to create your first item.</p>
            </div>
          ) : (() => {
            const pieceProducts    = products.filter(p => !(p.is_material === 1 || p.is_material === '1'));
            const materialProducts = products.filter(p =>   p.is_material === 1 || p.is_material === '1');

            const renderSection = (sectionProducts, sectionLabel, sectionIcon) => {
              if (sectionProducts.length === 0) return null;
              return (
                <div key={sectionLabel}>
                  {/* Section header */}
                  <div className="flex items-center gap-2 px-5 py-2.5 bg-neutral-50 border-b border-neutral-100 sticky top-0 z-10">
                    {sectionIcon}
                    <span className="text-xs font-bold text-neutral-500 uppercase tracking-widest">{sectionLabel}</span>
                    <span className="text-xs text-neutral-400 font-medium">({sectionProducts.length})</span>
                  </div>

                  {sectionProducts.map(product => {
                    const variants    = product.variants || [];
                    const isMat       = product.is_material === 1 || product.is_material === '1';
                    const isExpanded  = expandedProducts.has(product.id);
                    const totalStock  = variants.reduce((s, v) => s + (Number(v.stock_quantity) || 0), 0);
                    const hasLow      = !isMat && variants.some(v => v.stock_quantity > 0 && v.stock_quantity <= LOW_STOCK);
                    const hasOut      = !isMat && variants.some(v => v.stock_quantity <= 0);

                    return (
                      <div key={product.id} className="border-b border-neutral-100 last:border-b-0">

                        {/* ── Accordion header row ── */}
                        <div
                          className="flex items-center gap-3 px-5 py-3.5 hover:bg-neutral-50 cursor-pointer transition-colors select-none"
                          onClick={() => toggleExpand(product.id)}
                        >
                          {/* Chevron */}
                          <ChevronDown className={`w-4 h-4 text-neutral-400 flex-shrink-0 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />

                          {/* Icon */}
                          {isMat
                            ? <Layers className="w-4 h-4 text-primary-400 flex-shrink-0" />
                            : <Package className="w-4 h-4 text-neutral-300 flex-shrink-0" />}

                          {/* Name */}
                          <span className="font-semibold text-neutral-800 flex-1 text-sm">{product.name}</span>

                          {/* Variant count badge */}
                          <span className="text-xs px-2 py-0.5 bg-neutral-100 text-neutral-500 rounded-full font-medium">
                            {variants.length} variant{variants.length !== 1 ? 's' : ''}
                          </span>

                          {/* Stock summary */}
                          {!isMat && (
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                              hasOut  ? 'bg-danger-500/10 text-danger-500' :
                              hasLow  ? 'bg-amber-500/10 text-amber-600' :
                              'bg-secondary-500/10 text-secondary-600'
                            }`}>
                              {totalStock} {product.unit}
                            </span>
                          )}
                          {isMat && (
                            <span className="text-xs px-2.5 py-1 rounded-full bg-primary-50 text-primary-600 font-medium">
                              Material
                            </span>
                          )}

                          {/* Delete button */}
                          {isAdmin && (
                            <button
                              onClick={(e) => { e.stopPropagation(); setDeleteConfirm({ type: 'product', item: product }); }}
                              className="p-1.5 rounded-lg text-neutral-300 hover:text-danger-500 hover:bg-danger-500/10 transition-all flex-shrink-0"
                              title="Delete item & all variants"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {/* ── Expanded variants ── */}
                        {isExpanded && (
                          <div className="bg-neutral-50/60 border-t border-neutral-100">
                            {variants.length === 0 ? (
                              <p className="pl-16 py-3 text-xs text-neutral-400 italic">No variants yet — use Add Item</p>
                            ) : (() => {
                              // 7 data cols + 1 history-chevron col
                              const COLS = isAdmin ? 7 : 6;
                              return (
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="border-b border-neutral-100">
                                      <th className="pl-16 pr-4 py-2 text-left font-semibold text-neutral-400 uppercase tracking-wide">Colour</th>
                                      <th className="px-3 py-2 text-left font-semibold text-neutral-400 uppercase tracking-wide">Code</th>
                                      <th className="px-4 py-2 text-left font-semibold text-neutral-400 uppercase tracking-wide">Size</th>
                                      <th className="px-4 py-2 text-right font-semibold text-neutral-400 uppercase tracking-wide">Price</th>
                                      <th className="px-4 py-2 text-right font-semibold text-neutral-400 uppercase tracking-wide">Stock</th>
                                      <th className="px-4 py-2 text-left font-semibold text-neutral-400 uppercase tracking-wide">Unit</th>
                                      {isAdmin && <th className="px-4 py-2 w-10" />}
                                      <th className="w-6" />
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {variants.map(v => {
                                      const isOut = !isMat && v.stock_quantity <= 0;
                                      const isLow = !isMat && !isOut && v.stock_quantity <= LOW_STOCK;
                                      return (
                                        <VariantHistory
                                          key={v.id}
                                          product={product}
                                          variant={v}
                                          isMaterial={isMat}
                                          colSpan={COLS}
                                          onLotsRefresh={(pid) => {
                                            getMaterialLots({ product_id: pid, status: 'active' }).then(lots => {
                                              const ct = {};
                                              for (const lot of lots) ct[lot.color] = (ct[lot.color] || 0) + lot.remaining_meters;
                                              setMaterialLotsCache(prev => ({ ...prev, [pid]: ct }));
                                            }).catch(() => {});
                                          }}
                                          onStockRefresh={loadProducts}
                                        >
                                          <td className="pl-16 pr-4 py-2.5 text-neutral-600">{v.color || <span className="text-neutral-300">—</span>}</td>
                                          <td className="px-3 py-2.5 text-neutral-400 font-mono text-[11px]">{v.color_code || <span className="text-neutral-200">—</span>}</td>
                                          <td className="px-4 py-2.5 text-neutral-500">{v.size || <span className="text-neutral-300">—</span>}</td>
                                          <td className="px-4 py-2.5 text-right font-semibold text-neutral-700">{formatCurrency(v.price)}</td>
                                          <td className="px-4 py-2.5 text-right" onClick={e => e.stopPropagation()}>
                                            {isMat ? (() => {
                                              const totals = materialLotsCache[product.id];
                                              const m = totals?.[v.color];
                                              return m !== undefined
                                                ? <span className="font-semibold text-primary-600">{m.toFixed(1)} m</span>
                                                : <span className="text-neutral-300 italic text-xs">—</span>;
                                            })() : (
                                              <span className={`font-semibold ${isOut ? 'text-danger-500' : isLow ? 'text-amber-500' : 'text-neutral-700'}`}>
                                                {v.stock_quantity}
                                              </span>
                                            )}
                                          </td>
                                          <td className="px-4 py-2.5 text-neutral-400">{v.unit || product.unit}</td>
                                          {isAdmin && (
                                            <td className="px-4 py-2.5" onClick={e => e.stopPropagation()}>
                                              <div className="flex items-center gap-1">
                                                <button
                                                  onClick={() => openAdjModal(product, v, 'add')}
                                                  className="p-1 rounded-lg text-neutral-300 hover:text-secondary-600 hover:bg-secondary-50 transition-all"
                                                  title="Add / Remove stock"
                                                >
                                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                  onClick={() => openEditVariant(v)}
                                                  className="p-1 rounded-lg text-neutral-300 hover:text-primary-600 hover:bg-primary-50 transition-all"
                                                  title="Edit variant"
                                                >
                                                  <Edit2 className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                  onClick={() => setDeleteConfirm({ type: 'variant', item: v })}
                                                  className="p-1 rounded-lg text-neutral-300 hover:text-danger-500 hover:bg-danger-500/10 transition-all"
                                                  title="Delete variant"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                              </div>
                                            </td>
                                          )}
                                        </VariantHistory>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            };

            return (
              <>
                {renderSection(pieceProducts,    'Items',     <Package className="w-3.5 h-3.5 text-neutral-400" />)}
                {renderSection(materialProducts, 'Materials', <Layers  className="w-3.5 h-3.5 text-primary-400" />)}
              </>
            );
          })()}
        </div>
      )}

      {/* ── Tab: Stock Activity ── */}
      {activeTab === 'activity' && (
        <div className="flex-1 flex flex-col overflow-hidden mx-6 my-4 gap-4">

          {/* ── Add Stock Entry ───────────────────────────────────────────── */}
          <div className="flex-shrink-0 bg-white border border-neutral-200 rounded-xl p-5">
            <h3 className="font-bold text-sm text-neutral-800 mb-4">Add Stock Entry</h3>
            <div className="space-y-3">
              {/* Row 1: Date + Product */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-500 mb-1 block">Date *</label>
                  <input type="date" value={saDate} onChange={e => setSaDate(e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-500 mb-1 block">Product *</label>
                  <select value={saProduct?.id || ''} onChange={e => {
                    const p = products.find(x => x.id === Number(e.target.value)) || null;
                    setSaProduct(p); setSaColor(''); setSaSize(''); setSaRolls([{ kg:'', meters:'' }]);
                  }}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600">
                    <option value="">— select product —</option>
                    {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
              </div>

              {saProduct && (
                <>
                  {/* Row 2: Colour + Size (piece) or Colour (material) + Notes */}
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-neutral-500 mb-1 block">Colour</label>
                      {saProduct.variants?.length > 0 ? (
                        <select value={saColor} onChange={e => setSaColor(e.target.value)}
                          className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600">
                          <option value="">— any —</option>
                          {[...new Set(saProduct.variants.map(v => v.color).filter(Boolean))].map(c =>
                            <option key={c} value={c}>{c}</option>
                          )}
                        </select>
                      ) : (
                        <input type="text" value={saColor} onChange={e => setSaColor(e.target.value)}
                          placeholder="e.g. Black"
                          className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                      )}
                    </div>
                    {!saIsMaterial && (
                      <div>
                        <label className="text-xs font-semibold text-neutral-500 mb-1 block">Size</label>
                        <input type="text" value={saSize} onChange={e => setSaSize(e.target.value)}
                          placeholder="e.g. 32"
                          className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                      </div>
                    )}
                    <div>
                      <label className="text-xs font-semibold text-neutral-500 mb-1 block">Notes</label>
                      <input type="text" value={saNotes} onChange={e => setSaNotes(e.target.value)}
                        placeholder="Optional notes"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                    </div>
                  </div>

                  {/* Material: per-roll entry */}
                  {saIsMaterial ? (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                          Rolls {saIsFleece ? '(enter kg — meters auto-calculated)' : '(meters)'}
                        </label>
                        <button onClick={() => setSaRolls(p => [...p, { kg:'', meters:'' }])}
                          className="text-xs text-primary-600 font-medium flex items-center gap-1 hover:text-primary-700">
                          <Plus className="w-3.5 h-3.5" /> Add roll
                        </button>
                      </div>
                      <div className="grid grid-cols-12 gap-1.5 mb-1 px-1">
                        {saIsFleece ? (
                          <><div className="col-span-1 text-[10px] font-semibold text-neutral-400 uppercase">#</div>
                          <div className="col-span-4 text-[10px] font-semibold text-neutral-400 uppercase">kg</div>
                          <div className="col-span-4 text-[10px] font-semibold text-neutral-400 uppercase">meters (auto)</div>
                          <div className="col-span-3" /></>
                        ) : (
                          <><div className="col-span-1 text-[10px] font-semibold text-neutral-400 uppercase">#</div>
                          <div className="col-span-8 text-[10px] font-semibold text-neutral-400 uppercase">meters</div>
                          <div className="col-span-3" /></>
                        )}
                      </div>
                      <div className="space-y-1.5 max-h-44 overflow-y-auto">
                        {saRolls.map((roll, i) => (
                          <div key={i} className="grid grid-cols-12 gap-1.5 items-center">
                            <div className="col-span-1 text-xs text-neutral-400 text-right">{i + 1}</div>
                            {saIsFleece ? (
                              <>
                                <div className="col-span-4">
                                  <input type="number" min="0" step="0.1" value={roll.kg}
                                    onChange={e => updateSaRoll(i, 'kg', e.target.value)}
                                    placeholder="kg"
                                    className="w-full px-2 py-1.5 border border-neutral-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-600/20" />
                                </div>
                                <div className="col-span-4">
                                  <input type="number" min="0" step="0.1" value={roll.meters}
                                    onChange={e => updateSaRoll(i, 'meters', e.target.value)}
                                    placeholder="m"
                                    className="w-full px-2 py-1.5 border border-neutral-200 rounded-lg text-xs bg-neutral-50 focus:outline-none focus:ring-2 focus:ring-primary-600/20" />
                                </div>
                              </>
                            ) : (
                              <div className="col-span-8">
                                <input type="number" min="0" step="0.1" value={roll.meters}
                                  onChange={e => updateSaRoll(i, 'meters', e.target.value)}
                                  placeholder="meters"
                                  className="w-full px-2 py-1.5 border border-neutral-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-600/20" />
                              </div>
                            )}
                            <div className="col-span-3 flex justify-start">
                              <button onClick={() => setSaRolls(p => p.length > 1 ? p.filter((_, x) => x !== i) : p)}
                                className="p-1 text-neutral-300 hover:text-danger-500 transition-colors">
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      {saRolls.some(r => Number(r.meters) > 0 || Number(r.kg) > 0) && (
                        <p className="text-xs text-neutral-400 mt-1.5">
                          {saRolls.filter(r => Number(r.meters) > 0 || Number(r.kg) > 0).length} roll(s) · {' '}
                          {saRolls.reduce((s, r) => s + (Number(r.meters) || (Number(r.kg) * FLEECE_KG_RATIO) || 0), 0).toFixed(1)} m total
                        </p>
                      )}
                    </div>
                  ) : (
                    /* Piece good: single quantity */
                    <div className="w-40">
                      <label className="text-xs font-semibold text-neutral-500 mb-1 block">Quantity *</label>
                      <input type="number" min="0" step="any" value={saQty} onChange={e => setSaQty(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                    </div>
                  )}
                </>
              )}

              {saError && <p className="text-xs text-danger-500 bg-danger-50 px-3 py-2 rounded-lg">{saError}</p>}

              <div className="flex justify-end pt-1">
                <button onClick={handleSaSubmit} disabled={saSaving || !saProduct}
                  className="flex items-center gap-2 px-5 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-xl hover:bg-primary-700 disabled:opacity-40 transition-all">
                  {saSaving ? 'Saving…' : '+ Save Stock Entry'}
                </button>
              </div>
            </div>
          </div>

          {/* ── Activity Log ─────────────────────────────────────────────── */}
          <div className="flex-1 bg-white border border-neutral-200 rounded-xl flex flex-col overflow-hidden">
            <div className="flex-shrink-0 px-4 py-3 border-b border-neutral-100 flex flex-wrap gap-2 items-center justify-between">
              <h3 className="font-bold text-sm text-neutral-700">Stock History</h3>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-400 pointer-events-none" />
                  <input type="text" value={actSearch} onChange={e => setActSearch(e.target.value)}
                    placeholder="Search item or colour…"
                    className="pl-8 pr-3 py-1.5 text-xs border border-neutral-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 w-44" />
                </div>
                <select value={actFilterType} onChange={e => setActFilterType(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-neutral-200 rounded-lg bg-white focus:outline-none">
                  <option value="">All Types</option>
                  <option value="in">Stock In</option>
                  <option value="out">Sale / Out</option>
                </select>
                <input type="date" value={actFilterFrom} onChange={e => setActFilterFrom(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-neutral-200 rounded-lg bg-white focus:outline-none" />
                <input type="date" value={actFilterTo} onChange={e => setActFilterTo(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-neutral-200 rounded-lg bg-white focus:outline-none" />
                {(actSearch || actFilterType || actFilterFrom || actFilterTo) && (
                  <button onClick={() => { setActSearch(''); setActFilterType(''); setActFilterFrom(''); setActFilterTo(''); }}
                    className="text-xs text-neutral-400 hover:text-neutral-600">Clear</button>
                )}
                <button onClick={loadMovements} className="text-xs text-neutral-400 hover:text-neutral-600 p-1">
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          <div className="flex-1 overflow-auto">
            {movementsLoading ? (
              <div className="flex items-center justify-center h-full">
                <div className="animate-spin w-7 h-7 border-2 border-primary-600 border-t-transparent rounded-full" />
              </div>
            ) : (() => {
              const filtered = movements.filter(m => {
                const q = actSearch.toLowerCase();
                if (q && !m.product_name?.toLowerCase().includes(q) &&
                    !(m.color || '').toLowerCase().includes(q) &&
                    !(m.notes || '').toLowerCase().includes(q)) return false;
                if (actFilterType && m.event_type !== actFilterType) return false;
                if (actFilterFrom && m.event_date < actFilterFrom) return false;
                if (actFilterTo   && m.event_date > actFilterTo)   return false;
                return true;
              });
              if (filtered.length === 0) return (
                <div className="flex items-center justify-center h-full text-sm text-neutral-400">
                  {movements.length === 0 ? 'No activity yet.' : 'No records match.'}
                </div>
              );
              return (
                <table className="w-full text-sm">
                  <thead className="border-b border-neutral-100 sticky top-0 bg-white z-10">
                    <tr>
                      <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Date</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Item</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Colour</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Type</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Qty</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Reference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-50">
                    {filtered.map((m, idx) => {
                      const isIn  = m.event_type === 'in';
                      const isOut = m.event_type === 'out';
                      const qty   = Number(m.qty ?? 0);
                      const displayQty = m.unit === 'kg'
                        ? `${Math.abs(qty)} kg → ${m.converted_meters ? Math.abs(Number(m.converted_meters)).toFixed(1) + ' m' : '—'}`
                        : `${Math.abs(qty).toFixed(qty % 1 === 0 ? 0 : 1)} ${m.unit || ''}`;
                      return (
                        <tr key={idx} className="hover:bg-neutral-50 transition-colors">
                          <td className="px-5 py-3 text-xs text-neutral-400 whitespace-nowrap">
                            {m.event_date
                              ? new Date(m.event_date).toLocaleDateString('en-KE', { day:'2-digit', month:'short', year:'numeric' })
                              : '—'}
                          </td>
                          <td className="px-4 py-3 font-medium text-neutral-800">{m.product_name || '—'}</td>
                          <td className="px-4 py-3 text-neutral-500 text-xs">{m.color || <span className="text-neutral-300">—</span>}</td>
                          <td className="px-4 py-3">
                            {isIn ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-secondary-500/10 text-secondary-600">
                                <TrendingUp className="w-3 h-3" /> Stock In
                              </span>
                            ) : isOut ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-danger-500/10 text-danger-500">
                                <TrendingDown className="w-3 h-3" /> Sale / Out
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-neutral-100 text-neutral-500">
                                <Edit2 className="w-3 h-3" /> {m.event_type}
                              </span>
                            )}
                          </td>
                          <td className={`px-4 py-3 text-right font-bold whitespace-nowrap ${isIn ? 'text-secondary-500' : 'text-danger-500'}`}>
                            {isIn ? '+' : '-'}{displayQty}
                          </td>
                          <td className="px-4 py-3 text-xs text-neutral-400 max-w-[160px] truncate">
                            {m.notes || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              );
            })()}
          </div>
          </div>
        </div>
      )}

      {/* ── Add Item Modal ── */}
      {showAddItem && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-sm p-4 pt-8 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mb-8">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
              <h2 className="font-heading font-bold text-lg text-neutral-800">Add Item</h2>
              <button onClick={() => { setShowAddItem(false); resetAddItem(); }} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <div>
                <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">Category *</label>
                <div className="flex gap-2">
                  {[
                    { val: false, label: 'Item',     desc: 'Sold by pieces/rolls/units' },
                    { val: true,  label: 'Material', desc: 'Sold in meters, stocked in rolls' },
                  ].map(({ val, label, desc }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setAiIsMaterial(val);
                        if (val) setAiUnit('m');
                        else if (aiUnit === 'm') setAiUnit('pcs');
                      }}
                      className={`flex-1 py-2.5 px-3 rounded-xl border-2 text-left transition-all ${
                        aiIsMaterial === val
                          ? 'border-primary-600 bg-primary-50'
                          : 'border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      <p className={`text-sm font-semibold ${aiIsMaterial === val ? 'text-primary-700' : 'text-neutral-700'}`}>{label}</p>
                      <p className={`text-xs mt-0.5 ${aiIsMaterial === val ? 'text-primary-500' : 'text-neutral-400'}`}>{desc}</p>
                    </button>
                  ))}
                </div>
              </div>
              <Field label="Item Name *">
                <SearchableSelect value={aiName} onChange={setAiName}
                  options={distinctNames(products)} placeholder="e.g. Sewing Thread" allowCustom />
              </Field>

              {/* Color + Color Code */}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Colour">
                  <SearchableSelect value={aiColor} onChange={setAiColor}
                    options={distinctColors(products)} placeholder="e.g. Black" allowCustom />
                </Field>
                <Field label="Colour Code (optional)">
                  <input type="text" value={aiColorCode} onChange={e => setAiColorCode(e.target.value)}
                    placeholder="e.g. 549"
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                </Field>
              </div>

              {/* Size + Price + Unit */}
              <div className="grid grid-cols-2 gap-3">
                {!aiIsMaterial && (
                  <Field label="Size (optional)">
                    <input type="text" value={aiSize} onChange={e => setAiSize(e.target.value)}
                      placeholder="e.g. 24, L"
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                  </Field>
                )}
                <Field label="Price (Ksh) *">
                  <input type="number" min="0" step="0.01" value={aiPrice} onChange={e => setAiPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                </Field>
                {!aiIsMaterial && (
                  <Field label="Unit">
                    <select value={aiUnit} onChange={e => setAiUnit(e.target.value)}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600">
                      {UNITS.map(u => <option key={u}>{u}</option>)}
                    </select>
                  </Field>
                )}
              </div>

              {/* Non-material: initial stock */}
              {!aiIsMaterial && (
                <Field label="Initial Stock">
                  <input type="number" min="0" step="0.01" value={aiStock} onChange={e => setAiStock(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                </Field>
              )}

              {/* Material: multi-roll entry */}
              {aiIsMaterial && (() => {
                const isFleeceItem = aiName.toLowerCase().includes('fleece material');
                return (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">Rolls (optional)</p>

                    {/* Column headers */}
                    <div className="flex items-center gap-2">
                      <div className="w-12 flex-shrink-0" />
                      <p className="flex-1 min-w-0 text-[10px] font-semibold text-neutral-400 uppercase tracking-wide px-1">Meters</p>
                      <p className="flex-1 min-w-0 text-[10px] font-semibold text-neutral-400 uppercase tracking-wide px-1">
                        kg{isFleeceItem ? '' : ' (opt.)'}
                      </p>
                      <div className="w-6 flex-shrink-0" />
                    </div>

                    {/* Roll rows */}
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {aiRolls.map((roll, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <span className="w-12 flex-shrink-0 text-xs font-bold text-neutral-500">Roll {idx + 1}</span>
                          <input
                            type="number" min="0" step="0.1"
                            value={roll.meters}
                            onChange={e => updateAiRoll(idx, 'meters', e.target.value)}
                            placeholder="0.0"
                            className="flex-1 min-w-0 px-2 py-1.5 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                          />
                          <input
                            type="number" min="0" step="0.1"
                            value={roll.kg}
                            onChange={e => updateAiRoll(idx, 'kg', e.target.value)}
                            placeholder="0.0"
                            className="flex-1 min-w-0 px-2 py-1.5 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                          />
                          <button type="button" onClick={() => removeAiRoll(idx)}
                            className="w-6 flex-shrink-0 p-1 rounded text-neutral-300 hover:text-danger-500 transition-colors">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <button type="button" onClick={addAiRoll}
                      className="w-full py-2 border border-dashed border-neutral-300 rounded-xl text-sm font-medium text-neutral-500 hover:border-primary-400 hover:text-primary-600 hover:bg-primary-50 transition-all flex items-center justify-center gap-1.5">
                      <Plus className="w-3.5 h-3.5" /> Add Roll
                    </button>

                    {aiRolls.some(r => Number(r.meters) > 0) && (
                      <div className="px-3 py-2 bg-secondary-50 border border-secondary-100 rounded-lg text-xs text-secondary-700 flex items-center justify-between">
                        <span>Total</span>
                        <span className="font-bold">
                          {aiRolls.filter(r => Number(r.meters) > 0).length} roll{aiRolls.filter(r => Number(r.meters) > 0).length !== 1 ? 's' : ''} ·{' '}
                          {aiRolls.reduce((s, r) => s + (Number(r.meters) || 0), 0).toFixed(1)} m
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}
              {aiError && <p className="text-sm text-danger-500">{aiError}</p>}
              <div className="flex gap-2 pt-1">
                <button onClick={() => { setShowAddItem(false); resetAddItem(); }}
                  className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50">Cancel</button>
                <button onClick={handleAddItem} disabled={aiSaving}
                  className="flex-1 py-2.5 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 disabled:opacity-60 transition-all">
                  {aiSaving ? 'Adding...' : 'Add Item'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Add Stock Modal ── */}
      {showAddStock && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-sm p-4 pt-8 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mb-8">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
              <h2 className="font-heading font-bold text-lg text-neutral-800">Add Stock</h2>
              <button onClick={() => { setShowAddStock(false); setAsProduct(null); resetAsRolls(); setAsVariant(null); setAsQty(''); setAsReason('Purchase'); }} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">

              {/* Item / Material type selector */}
              <Field label="Material Type">
                <SearchableSelect
                  value={asProduct?.name || ''}
                  onChange={name => {
                    const p = products.find(x => x.name === name);
                    setAsProduct(p || null);
                    setAsVariant(null);
                    setAsRolls([{ kg: '', meters: '' }]);
                    // Auto-select colour when product has exactly one variant
                    if (p?.is_material && p.variants?.length === 1) {
                      setAsColor(p.variants[0].color || '');
                      setAsColorCode(p.variants[0].color_code || '');
                    } else {
                      setAsColor('');
                      setAsColorCode('');
                    }
                  }}
                  options={[
                    ...products.filter(p => p.is_material).map(p => p.name),
                    ...products.filter(p => !p.is_material).map(p => p.name),
                  ]}
                  placeholder="Search material or item..."
                />
              </Field>

              {/* Material flow */}
              {asProduct && isMaterialProduct && (
                <>
                  {/* Colour + Colour code */}
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Colour">
                      <SearchableSelect
                        value={asColor}
                        onChange={color => {
                          setAsColor(color);
                          const v = asProduct.variants?.find(x => x.color === color);
                          setAsColorCode(v?.color_code || '');
                          setAsRolls([{ kg: '', meters: '' }]);
                        }}
                        options={(asProduct.variants || []).map(v => v.color).filter(Boolean)}
                        placeholder="Select colour..."
                      />
                    </Field>
                    <Field label="Colour Code (optional)">
                      <input type="text" value={asColorCode} onChange={e => setAsColorCode(e.target.value)}
                        placeholder="e.g. 549"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                    </Field>
                  </div>

                  {asColor && (
                    <div className="space-y-2">
                      {/* Roll headers */}
                      <div className="flex items-center gap-2">
                        <div className="w-12 flex-shrink-0" />
                        <p className="flex-1 min-w-0 text-[10px] font-semibold text-neutral-400 uppercase tracking-wide px-1">Meters</p>
                        <p className="flex-1 min-w-0 text-[10px] font-semibold text-neutral-400 uppercase tracking-wide px-1">
                          kg{isFleece ? '' : ' (opt.)'}
                        </p>
                        <div className="w-6 flex-shrink-0" />
                      </div>

                      {/* Roll rows */}
                      <div className="space-y-1.5 max-h-60 overflow-y-auto">
                        {asRolls.map((roll, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <span className="w-12 flex-shrink-0 text-xs font-bold text-neutral-500">Roll {idx + 1}</span>
                            <input
                              type="number" min="0" step="0.1"
                              value={roll.meters}
                              onChange={e => updateRoll(idx, 'meters', e.target.value)}
                              placeholder="0.0"
                              className="flex-1 min-w-0 px-2 py-1.5 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                            />
                            <input
                              type="number" min="0" step="0.1"
                              value={roll.kg}
                              onChange={e => updateRoll(idx, 'kg', e.target.value)}
                              placeholder="0.0"
                              className="flex-1 min-w-0 px-2 py-1.5 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                            />
                            <button type="button" onClick={() => removeRoll(idx)}
                              className="w-6 flex-shrink-0 p-1 rounded text-neutral-300 hover:text-danger-500 transition-colors">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <button type="button" onClick={addRoll}
                        className="w-full py-2 border border-dashed border-neutral-300 rounded-xl text-sm font-medium text-neutral-500 hover:border-primary-400 hover:text-primary-600 hover:bg-primary-50 transition-all flex items-center justify-center gap-1.5">
                        <Plus className="w-3.5 h-3.5" /> Add Roll
                      </button>

                      {asRolls.some(r => Number(r.meters) > 0) && (
                        <div className="px-3 py-2 bg-secondary-50 border border-secondary-100 rounded-lg text-xs text-secondary-700 flex items-center justify-between">
                          <span>Total</span>
                          <span className="font-bold">
                            {asRolls.filter(r => Number(r.meters) > 0).length} roll{asRolls.filter(r => Number(r.meters) > 0).length !== 1 ? 's' : ''} ·{' '}
                            {asRolls.reduce((s, r) => s + (Number(r.meters) || 0), 0).toFixed(1)} m
                            {isFleece && asRolls.some(r => Number(r.kg) > 0) && ` · ${asRolls.reduce((s, r) => s + (Number(r.kg) || 0), 0).toFixed(1)} kg`}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* Non-material flow: variant + quantity */}
              {asProduct && !isMaterialProduct && (
                <>
                  <Field label="Variant">
                    <select value={asVariant?.id || ''} onChange={e => {
                      const v = asVariants.find(x => x.id === Number(e.target.value));
                      setAsVariant(v || null);
                    }}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600">
                      <option value="">Select variant...</option>
                      {asVariants.map(v => (
                        <option key={v.id} value={v.id}>{variantLabel(v)} — {formatCurrency(v.price)} · stock: {v.stock_quantity}</option>
                      ))}
                    </select>
                  </Field>
                  {asVariant && (
                    <div className="px-3 py-2 bg-secondary-50 rounded-lg border border-secondary-100 text-xs text-secondary-700 flex items-center justify-between">
                      <span>Current stock</span>
                      <span className="font-bold">{asVariant.stock_quantity} {asVariant.unit || asProduct?.unit}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Quantity">
                      <input type="number" min="1" step="1" value={asQty} onChange={e => setAsQty(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                    </Field>
                    <Field label="Reason">
                      <select value={asReason} onChange={e => setAsReason(e.target.value)}
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600">
                        {['Purchase', 'Return', 'Adjustment', 'Other'].map(r => <option key={r}>{r}</option>)}
                      </select>
                    </Field>
                  </div>
                </>
              )}

              {asError && <p className="text-sm text-danger-500">{asError}</p>}
              <div className="flex gap-2 pt-1">
                <button onClick={() => { setShowAddStock(false); setAsProduct(null); resetAsRolls(); setAsVariant(null); setAsQty(''); setAsReason('Purchase'); }}
                  className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50">Cancel</button>
                <button onClick={handleAddStock} disabled={asSaving}
                  className="flex-1 py-2.5 bg-secondary-500 text-white font-semibold rounded-xl hover:bg-secondary-600 disabled:opacity-60 transition-all">
                  {(() => {
                    if (asSaving) return 'Saving...';
                    if (!isMaterialProduct) return 'Add Stock';
                    const n = asRolls.filter(r => Number(r.meters) > 0).length;
                    return n > 0 ? `Save ${n} Roll${n !== 1 ? 's' : ''}` : 'Save Rolls';
                  })()}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Stock Adjustment Modal ── */}
      {showAdjModal && adjProduct && adjVariant && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-sm p-4 pt-8 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mb-8">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
              <div>
                <h2 className="font-heading font-bold text-lg text-neutral-800">Adjust Stock</h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  {adjProduct.name}{adjVariant.color ? ` · ${adjVariant.color}` : ''}{adjVariant.color_code ? ` (${adjVariant.color_code})` : ''}
                </p>
              </div>
              <button onClick={() => setShowAdjModal(false)} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">

              {/* Add / Remove toggle */}
              <div className="flex gap-2 bg-neutral-100 p-1 rounded-xl">
                {[['add','Add Stock'],['remove','Remove Stock']].map(([m, label]) => (
                  <button key={m} type="button" onClick={() => { setAdjMode(m); setAdjError(''); setAdjQty(''); setAdjRemoveM(''); setAdjRolls([{kg:'',meters:''}]); }}
                    className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                      adjMode === m
                        ? m === 'add' ? 'bg-white shadow-sm text-secondary-600' : 'bg-white shadow-sm text-danger-500'
                        : 'text-neutral-400 hover:text-neutral-600'
                    }`}>{label}</button>
                ))}
              </div>

              {/* ADD mode */}
              {adjMode === 'add' && (() => {
                const isMat = adjProduct.is_material === 1;
                const isFl = isMat && adjProduct.name?.toLowerCase().includes('fleece material');
                if (isMat) {
                  return (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="w-12 flex-shrink-0" />
                        <p className="flex-1 min-w-0 text-[10px] font-semibold text-neutral-400 uppercase tracking-wide px-1">Meters</p>
                        <p className="flex-1 min-w-0 text-[10px] font-semibold text-neutral-400 uppercase tracking-wide px-1">kg{isFl ? '' : ' (opt.)'}</p>
                        <div className="w-6 flex-shrink-0" />
                      </div>
                      <div className="space-y-1.5 max-h-52 overflow-y-auto">
                        {adjRolls.map((roll, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <span className="w-12 flex-shrink-0 text-xs font-bold text-neutral-500">Roll {idx + 1}</span>
                            <input type="number" min="0" step="0.1" value={roll.meters}
                              onChange={e => updateAdjRoll(idx, 'meters', e.target.value)}
                              placeholder="0.0"
                              className="flex-1 min-w-0 px-2 py-1.5 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                            <input type="number" min="0" step="0.1" value={roll.kg}
                              onChange={e => updateAdjRoll(idx, 'kg', e.target.value)}
                              placeholder="0.0"
                              className="flex-1 min-w-0 px-2 py-1.5 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                            <button type="button" onClick={() => setAdjRolls(prev => prev.length > 1 ? prev.filter((_,i) => i !== idx) : prev)}
                              className="w-6 flex-shrink-0 p-1 rounded text-neutral-300 hover:text-danger-500 transition-colors">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <button type="button" onClick={() => setAdjRolls(prev => [...prev, { kg: '', meters: '' }])}
                        className="w-full py-2 border border-dashed border-neutral-300 rounded-xl text-sm font-medium text-neutral-500 hover:border-primary-400 hover:text-primary-600 hover:bg-primary-50 transition-all flex items-center justify-center gap-1.5">
                        <Plus className="w-3.5 h-3.5" /> Add Roll
                      </button>
                      {adjRolls.some(r => Number(r.meters) > 0) && (
                        <div className="px-3 py-2 bg-secondary-50 border border-secondary-100 rounded-lg text-xs text-secondary-700 flex items-center justify-between">
                          <span>Total</span>
                          <span className="font-bold">
                            {adjRolls.filter(r => Number(r.meters) > 0).length} roll{adjRolls.filter(r => Number(r.meters) > 0).length !== 1 ? 's' : ''} · {adjRolls.reduce((s,r) => s + (Number(r.meters)||0), 0).toFixed(1)} m
                          </span>
                        </div>
                      )}
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">Quantity</label>
                      <input type="number" min="1" step="1" value={adjQty} onChange={e => setAdjQty(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">Reason</label>
                      <select value={adjReason} onChange={e => setAdjReason(e.target.value)}
                        className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600">
                        <option value="">Purchase</option>
                        <option>Return</option>
                        <option>Adjustment</option>
                        <option>Other</option>
                      </select>
                    </div>
                  </div>
                );
              })()}

              {/* REMOVE mode */}
              {adjMode === 'remove' && (() => {
                const isMat = adjProduct.is_material === 1;
                return (
                  <div className="space-y-3">
                    <div className="px-3 py-2.5 bg-danger-500/5 border border-danger-500/20 rounded-xl text-xs text-danger-600">
                      Stock will be permanently deducted (FIFO for materials).
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">
                          {isMat ? 'Meters to Remove' : 'Quantity to Remove'}
                        </label>
                        <input type="number"
                          min={isMat ? '0.1' : '1'}
                          step={isMat ? '0.1' : '1'}
                          value={isMat ? adjRemoveM : adjQty}
                          onChange={e => isMat ? setAdjRemoveM(e.target.value) : setAdjQty(e.target.value)}
                          placeholder="0"
                          className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-danger-500/20 focus:border-danger-500" />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">Reason</label>
                        <select value={adjReason} onChange={e => setAdjReason(e.target.value)}
                          className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-danger-500/20 focus:border-danger-500">
                          <option value="">Damage</option>
                          <option>Loss</option>
                          <option>Expired</option>
                          <option>Correction</option>
                          <option>Other</option>
                        </select>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {adjError && <p className="text-sm text-danger-500">{adjError}</p>}
              <div className="flex gap-2 pt-1">
                <button onClick={() => setShowAdjModal(false)}
                  className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50">Cancel</button>
                <button onClick={handleAdjSubmit} disabled={adjSaving}
                  className={`flex-1 py-2.5 font-semibold rounded-xl disabled:opacity-60 transition-all text-white ${
                    adjMode === 'add' ? 'bg-secondary-500 hover:bg-secondary-600' : 'bg-danger-500 hover:bg-danger-600'
                  }`}>
                  {adjSaving ? 'Saving...' : adjMode === 'add' ? 'Add Stock' : 'Remove Stock'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Variant Modal ── */}
      {editVariant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
              <h2 className="font-heading font-bold text-lg text-neutral-800">Edit Variant</h2>
              <button onClick={() => setEditVariant(null)} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Colour">
                  <input type="text" value={evColor} onChange={e => setEvColor(e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                </Field>
                <Field label="Colour Code (optional)">
                  <input type="text" value={evColorCode} onChange={e => setEvColorCode(e.target.value)}
                    placeholder="e.g. 549"
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Size">
                  <input type="text" value={evSize} onChange={e => setEvSize(e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                </Field>
                <Field label="Price (Ksh) *">
                  <input type="number" min="0" step="0.01" value={evPrice} onChange={e => setEvPrice(e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600" />
                </Field>
              </div>
              {evError && <p className="text-sm text-danger-500">{evError}</p>}
              <div className="flex gap-2 pt-1">
                <button onClick={() => setEditVariant(null)}
                  className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50">Cancel</button>
                <button onClick={handleEditVariant} disabled={evSaving}
                  className="flex-1 py-2.5 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 disabled:opacity-60 transition-all">
                  {evSaving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirm ── */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-danger-500/10 flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-danger-500" />
              </div>
              <div>
                <h3 className="font-heading font-bold text-neutral-800">
                  {deleteConfirm.type === 'product' ? 'Delete Item' : 'Delete Variant'}
                </h3>
                <p className="text-sm text-neutral-500 mt-0.5">This cannot be undone.</p>
              </div>
            </div>
            <p className="text-sm text-neutral-600 mb-5">
              {deleteConfirm.type === 'product'
                ? <>Delete <strong>{deleteConfirm.item.name}</strong> and all its variants?</>
                : <>Delete variant <strong>{variantLabel(deleteConfirm.item)}</strong>?</>}
            </p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteConfirm(null)}
                className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50">Cancel</button>
              <button onClick={handleDelete}
                className="flex-1 py-2.5 bg-danger-500 text-white font-semibold rounded-xl hover:bg-danger-600 transition-all">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function Field({ label, children }) {
  return (
    <div>
      <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">{label}</label>
      {children}
    </div>
  );
}

function SearchableSelect({ value, onChange, options, placeholder, allowCustom = false }) {
  const [query, setQuery] = useState('');
  const [open, setOpen]   = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const inputVal  = allowCustom ? value : (open ? query : (value || ''));
  const searchTerm = allowCustom ? value : query;
  const filtered  = options.filter(o => o.toLowerCase().includes((searchTerm || '').toLowerCase()));

  return (
    <div ref={ref} className="relative">
      <div className="relative flex items-center">
        <Search className="absolute left-2.5 w-3.5 h-3.5 text-neutral-400 pointer-events-none" />
        <input type="text" value={inputVal}
          placeholder={(!allowCustom && value) ? value : placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            if (allowCustom) onChange(e.target.value); else setQuery(e.target.value);
            setOpen(true);
          }}
          className="w-full pl-8 pr-7 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 bg-white text-neutral-700"
        />
        {value && (
          <button onMouseDown={(e) => { e.stopPropagation(); onChange(''); setQuery(''); setOpen(false); }}
            className="absolute right-2 p-0.5 rounded text-neutral-400 hover:text-neutral-700">
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      {open && filtered.length > 0 && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-neutral-200 rounded-lg shadow-lg max-h-52 overflow-y-auto">
          {filtered.map(opt => (
            <button key={opt} onMouseDown={() => { onChange(opt); setQuery(''); setOpen(false); }}
              className={`w-full text-left px-3 py-2 text-sm hover:bg-primary-50 hover:text-primary-700 transition-colors ${opt === value ? 'bg-primary-50 text-primary-700 font-medium' : 'text-neutral-700'}`}>
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
