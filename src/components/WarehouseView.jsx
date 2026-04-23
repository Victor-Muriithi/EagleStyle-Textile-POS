import React, { useState, useEffect, useRef } from 'react';
import {
  Plus, ArrowRight, Package, Layers, RefreshCw, AlertCircle,
} from 'lucide-react';
import {
  getProducts, getMaterialLots, getPieceStock,
  getStockTransfers, createMaterialLot, receivePieceStock, createStockTransfer,
} from '../utils/api';
import { formatCurrency, formatDateTime } from '../utils/formatter';

// ─── Helpers ────────────────────────────────────────────────────────────────

function TabBar({ tabs, active, onSelect }) {
  return (
    <div className="flex gap-0 border-b border-neutral-200 bg-white px-6 flex-shrink-0">
      {tabs.map(([id, label]) => (
        <button
          key={id}
          onClick={() => onSelect(id)}
          className={`px-4 py-3 text-sm font-semibold border-b-2 transition-all ${
            active === id
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-neutral-500 hover:text-neutral-700'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// ─── Warehouse Stock Tab ─────────────────────────────────────────────────────

function StockTab({ materialLots, pieceStock, loading, onRefresh }) {
  const [matFilter, setMatFilter] = useState('');

  const filteredLots = materialLots.filter(l =>
    !matFilter || l.product_name?.toLowerCase().includes(matFilter.toLowerCase()) ||
    l.color?.toLowerCase().includes(matFilter.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-heading font-bold text-neutral-800">Warehouse Inventory</h3>
        <button
          onClick={onRefresh}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition-all"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Material Lots */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-semibold text-neutral-700 flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary-500" /> Material Rolls
            <span className="text-xs font-normal text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-full">
              {materialLots.length} roll{materialLots.length !== 1 ? 's' : ''}
            </span>
          </h4>
          <input
            type="text"
            value={matFilter}
            onChange={e => setMatFilter(e.target.value)}
            placeholder="Filter by name or color..."
            className="px-3 py-1.5 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 w-48"
          />
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin w-6 h-6 border-2 border-primary-600 border-t-transparent rounded-full" />
          </div>
        ) : filteredLots.length === 0 ? (
          <div className="text-center py-8 text-neutral-400 text-sm bg-neutral-50 rounded-xl border border-neutral-200">
            No material rolls in warehouse
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Material</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Color</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Code</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Original</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Remaining</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Notes</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Received</th>
                </tr>
              </thead>
              <tbody>
                {filteredLots.map((lot, i) => (
                  <tr key={lot.id} className={i % 2 === 0 ? 'bg-white' : 'bg-neutral-50/50'}>
                    <td className="px-4 py-3 font-medium text-neutral-800">{lot.product_name}</td>
                    <td className="px-4 py-3 text-neutral-600">{lot.color}</td>
                    <td className="px-4 py-3 text-neutral-400 text-xs">{lot.color_code || '—'}</td>
                    <td className="px-4 py-3 text-right text-neutral-600">{lot.length_meters}m</td>
                    <td className="px-4 py-3 text-right">
                      <span className={`font-semibold ${lot.remaining_meters < 5 ? 'text-red-500' : 'text-neutral-800'}`}>
                        {lot.remaining_meters}m
                      </span>
                    </td>
                    <td className="px-4 py-3 text-neutral-400 text-xs max-w-xs truncate">{lot.notes || '—'}</td>
                    <td className="px-4 py-3 text-neutral-400 text-xs">{formatDateTime(lot.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Piece Stock */}
      <div>
        <h4 className="text-sm font-semibold text-neutral-700 flex items-center gap-2 mb-3">
          <Package className="w-4 h-4 text-amber-500" /> Piece Items
          <span className="text-xs font-normal text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-full">
            {pieceStock.length} item{pieceStock.length !== 1 ? 's' : ''}
          </span>
        </h4>
        {pieceStock.length === 0 ? (
          <div className="text-center py-8 text-neutral-400 text-sm bg-neutral-50 rounded-xl border border-neutral-200">
            No piece items in warehouse
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Product</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Category</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Color</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Quantity</th>
                </tr>
              </thead>
              <tbody>
                {pieceStock.map((ps, i) => (
                  <tr key={ps.id} className={i % 2 === 0 ? 'bg-white' : 'bg-neutral-50/50'}>
                    <td className="px-4 py-3 font-medium text-neutral-800">{ps.product_name}</td>
                    <td className="px-4 py-3 text-neutral-500">{ps.category}</td>
                    <td className="px-4 py-3 text-neutral-500">{ps.color || '—'}</td>
                    <td className="px-4 py-3 text-right font-semibold text-neutral-800">
                      {ps.quantity} {ps.unit || 'pcs'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Receive Stock Tab ───────────────────────────────────────────────────────

function ReceiveTab({ products, materialLots, allMaterialLots, onSuccess, currentUser }) {
  const [mode, setMode] = useState('material');
  const [showModal, setShowModal] = useState(false);

  // Modal state
  const [matProductId, setMatProductId] = useState('');
  const [matColor, setMatColor] = useState('');
  const [matColorCode, setMatColorCode] = useState('');
  const [rolls, setRolls] = useState([{ meters: '', kg: '' }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Color combobox
  const [colorOpen, setColorOpen] = useState(false);
  const colorRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (colorRef.current && !colorRef.current.contains(e.target)) setColorOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Piece form
  const [pcBaseName, setPcBaseName] = useState('');
  const [pcColor, setPcColor] = useState('');
  const [pcColorCode, setPcColorCode] = useState('');
  const [pcColorOpen, setPcColorOpen] = useState(false);
  const [pcQty, setPcQty] = useState('');
  const [pcSaving, setPcSaving] = useState(false);
  const [pcError, setPcError] = useState('');
  const pcColorRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (pcColorRef.current && !pcColorRef.current.contains(e.target)) setPcColorOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const materialProducts = products.filter(p => p.is_material === 1 || p.is_material === '1');
  const pieceProducts = products.filter(p => !p.is_material || p.is_material === 0 || p.is_material === '0');

  const selectedMat = materialProducts.find(p => String(p.id) === String(matProductId));
  const isCanvas = selectedMat?.name === 'Canvas';

  // Unique colors across all lots ever received for the selected material
  const knownColors = (() => {
    if (!matProductId) return [];
    const seen = new Map(); // color -> color_code
    for (const lot of allMaterialLots) {
      if (String(lot.product_id) === String(matProductId)) {
        seen.set(lot.color, lot.color_code || seen.get(lot.color) || '');
      }
    }
    return Array.from(seen.entries()).map(([color, code]) => ({ color, code }));
  })();

  const filteredColors = matColor.trim()
    ? knownColors.filter(c => c.color.toLowerCase().includes(matColor.toLowerCase()))
    : knownColors;

  const selectColor = (color, code) => {
    setMatColor(color);
    setMatColorCode(code || '');
    setColorOpen(false);
  };

  const openModal = () => {
    setMatProductId(''); setMatColor(''); setMatColorCode('');
    setRolls([{ meters: '', kg: '' }]);
    setError(''); setColorOpen(false);
    setShowModal(true);
  };

  const closeModal = () => { setShowModal(false); setColorOpen(false); };

  const handleMatProductChange = (id) => {
    setMatProductId(id);
    setMatColor(''); setMatColorCode('');
    const p = materialProducts.find(px => String(px.id) === String(id));
    if (p?.name === 'Canvas') {
      setRolls(prev => prev.map(r => ({ ...r, meters: '50' })));
    }
  };

  const updateRoll = (idx, field, value) => {
    setRolls(prev => prev.map((r, i) => i === idx ? { ...r, [field]: value } : r));
  };

  const addRollRow = () => setRolls(prev => [...prev, { meters: '', kg: '' }]);

  const removeRollRow = (idx) => {
    if (rolls.length === 1) return;
    setRolls(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    setError('');
    if (!matProductId) { setError('Select a material type.'); return; }
    if (!matColor.trim()) { setError('Enter the color.'); return; }
    const validRolls = rolls.filter(r => r.meters && Number(r.meters) > 0);
    if (validRolls.length === 0) { setError('At least one roll with meters > 0 is required.'); return; }

    setSaving(true);
    try {
      for (const roll of validRolls) {
        await createMaterialLot({
          product_id: Number(matProductId),
          color: matColor.trim(),
          color_code: matColorCode.trim() || null,
          length_meters: Number(roll.meters),
          location: 'warehouse',
          notes: roll.kg ? `${roll.kg} kg` : null,
        });
      }
      closeModal();
      onSuccess(`${validRolls.length} roll${validRolls.length > 1 ? 's' : ''} added to warehouse.`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save rolls.');
    } finally {
      setSaving(false);
    }
  };

  // Deduplicated piece product names
  const pieceBaseNames = [...new Map(pieceProducts.map(p => [p.name, p])).values()];

  // Known colours for the selected base product name
  const pcKnownColors = (() => {
    if (!pcBaseName) return [];
    const seen = new Map();
    for (const p of pieceProducts) {
      if (p.name === pcBaseName && p.color) {
        seen.set(p.color, p.color_code || seen.get(p.color) || '');
      }
    }
    return Array.from(seen.entries()).map(([color, code]) => ({ color, code }));
  })();

  const pcFilteredColors = pcColor.trim()
    ? pcKnownColors.filter(c => c.color.toLowerCase().includes(pcColor.toLowerCase()))
    : pcKnownColors;

  const selectPcColor = (color, code) => {
    setPcColor(color);
    setPcColorCode(code || '');
    setPcColorOpen(false);
  };

  const handleSavePiece = async (e) => {
    e.preventDefault();
    setPcError('');
    if (!pcBaseName || !pcQty || Number(pcQty) <= 0) {
      setPcError('Product and quantity are required.');
      return;
    }
    // Find product_id: prefer name+colour match, fall back to name-only
    const match =
      pieceProducts.find(p => p.name === pcBaseName && p.color?.toLowerCase() === pcColor.trim().toLowerCase()) ||
      pieceProducts.find(p => p.name === pcBaseName);
    if (!match) { setPcError('Could not find matching product.'); return; }
    setPcSaving(true);
    try {
      await receivePieceStock({
        product_id: Number(match.id),
        location: 'warehouse',
        quantity: Number(pcQty),
        performed_by: currentUser?.username || 'admin',
      });
      setPcBaseName(''); setPcColor(''); setPcColorCode(''); setPcQty('');
      onSuccess('Stock received into warehouse.');
    } catch (err) {
      setPcError(err.response?.data?.error || 'Failed to receive stock.');
    } finally {
      setPcSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex gap-2 mb-6">
        {[['material', 'Material Rolls'], ['piece', 'Piece Items']].map(([v, label]) => (
          <button
            key={v}
            onClick={() => setMode(v)}
            className={`flex-1 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all ${
              mode === v
                ? 'border-primary-600 bg-primary-50 text-primary-700'
                : 'border-neutral-200 text-neutral-500 hover:border-neutral-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Material Rolls view ── */}
      {mode === 'material' && (
        <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          {/* Add Rolls button */}
          <button
            onClick={openModal}
            className="w-full flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-primary-600 hover:bg-primary-50 transition-colors border-b border-dashed border-neutral-200"
          >
            <Plus className="w-4 h-4" /> Add Rolls to Warehouse
          </button>

          {/* Existing warehouse rolls list */}
          {materialLots.length === 0 ? (
            <div className="px-5 py-8 text-center text-neutral-400 text-sm">
              No rolls in warehouse yet. Click <strong>Add Rolls to Warehouse</strong> to receive stock.
            </div>
          ) : (
            materialLots.map((lot, idx) => (
              <div key={lot.id} className="flex items-center gap-3 px-5 py-3 border-b border-neutral-100 last:border-b-0">
                <div className="w-6 h-6 rounded-full bg-primary-100 text-primary-700 text-xs font-bold flex items-center justify-center flex-shrink-0">
                  {idx + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-neutral-800">
                    {lot.product_name}
                    <span className="ml-2 text-xs font-normal text-neutral-500">
                      {lot.color}{lot.color_code ? ` (${lot.color_code})` : ''}
                    </span>
                  </p>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    {lot.length_meters}m{lot.notes ? ` · ${lot.notes}` : ''}
                  </p>
                </div>
                <span className="text-sm font-bold text-neutral-700 flex-shrink-0">
                  {lot.remaining_meters}m
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* ── Piece Items ── */}
      {mode === 'piece' && (
        <form onSubmit={handleSavePiece} className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
          <h3 className="font-heading font-bold text-neutral-800 text-base flex items-center gap-2">
            <Package className="w-4 h-4 text-primary-600" /> Receive Piece Items into Warehouse
          </h3>

          {/* Product name (deduplicated) */}
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">Product *</label>
            <select
              value={pcBaseName}
              onChange={e => { setPcBaseName(e.target.value); setPcColor(''); setPcColorCode(''); }}
              className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
            >
              <option value="">Select product...</option>
              {pieceBaseNames.map(p => (
                <option key={p.id} value={p.name}>{p.name}</option>
              ))}
            </select>
          </div>

          {/* Colour + Colour Code */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">
                Colour <span className="font-normal text-neutral-400">(optional)</span>
              </label>
              <div className="relative" ref={pcColorRef}>
                <input
                  type="text"
                  value={pcColor}
                  onChange={e => { setPcColor(e.target.value); setPcColorOpen(true); }}
                  onFocus={() => setPcColorOpen(true)}
                  placeholder="Type or select..."
                  autoComplete="off"
                  className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
                {pcColorOpen && pcFilteredColors.length > 0 && (
                  <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-neutral-200 rounded-xl shadow-lg max-h-44 overflow-y-auto">
                    {pcFilteredColors.map(({ color, code }) => (
                      <li key={color}>
                        <button
                          type="button"
                          onMouseDown={e => { e.preventDefault(); selectPcColor(color, code); }}
                          className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-primary-50 transition-colors text-sm"
                        >
                          <span className="font-medium text-neutral-800">{color}</span>
                          {code && <span className="text-xs text-neutral-400 ml-2">{code}</span>}
                        </button>
                      </li>
                    ))}
                    {pcColor.trim() && !pcFilteredColors.some(c => c.color.toLowerCase() === pcColor.trim().toLowerCase()) && (
                      <li>
                        <button
                          type="button"
                          onMouseDown={e => { e.preventDefault(); selectPcColor(pcColor.trim(), ''); }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-primary-50 transition-colors text-sm text-primary-600"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Use "<strong>{pcColor.trim()}</strong>"</span>
                        </button>
                      </li>
                    )}
                  </ul>
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">
                Colour Code <span className="font-normal text-neutral-400">(optional)</span>
              </label>
              <input
                type="text"
                value={pcColorCode}
                onChange={e => setPcColorCode(e.target.value)}
                placeholder="e.g. 549"
                className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
              />
            </div>
          </div>

          {/* Quantity */}
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">Quantity *</label>
            <input
              type="number" min="1" step="1" value={pcQty}
              onChange={e => setPcQty(e.target.value)} placeholder="e.g. 50"
              className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
            />
          </div>

          {pcError && <p className="text-xs text-red-500 bg-red-50 px-3 py-2 rounded-lg">{pcError}</p>}
          <button type="submit" disabled={pcSaving}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold rounded-xl disabled:opacity-50 transition-all"
          >
            <Plus className="w-4 h-4" />
            {pcSaving ? 'Saving...' : 'Receive to Warehouse'}
          </button>
        </form>
      )}

      {/* ── Add Rolls Modal ── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col max-h-[90vh]">

            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-100">
              <h2 className="font-heading font-bold text-xl text-neutral-900">Add Rolls to Warehouse</h2>
              <button onClick={closeModal} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 transition-all">
                <Plus className="w-5 h-5 rotate-45" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

              {/* Material type */}
              <div>
                <label className="block text-sm font-semibold text-neutral-700 mb-1.5">Material Type *</label>
                <select
                  value={matProductId}
                  onChange={e => handleMatProductChange(e.target.value)}
                  autoFocus
                  className="w-full px-4 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                >
                  <option value="">Select material type...</option>
                  {materialProducts.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              {/* Colour combobox + Colour code */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-1.5">Colour *</label>
                  <div className="relative" ref={colorRef}>
                    <input
                      type="text"
                      value={matColor}
                      onChange={e => { setMatColor(e.target.value); setColorOpen(true); }}
                      onFocus={() => setColorOpen(true)}
                      placeholder="Type or select colour..."
                      autoComplete="off"
                      className="w-full px-4 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                    />
                    {colorOpen && filteredColors.length > 0 && (
                      <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-neutral-200 rounded-xl shadow-lg max-h-44 overflow-y-auto">
                        {filteredColors.map(({ color, code }) => (
                          <li key={color}>
                            <button
                              type="button"
                              onMouseDown={e => { e.preventDefault(); selectColor(color, code); }}
                              className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-primary-50 transition-colors text-sm"
                            >
                              <span className="font-medium text-neutral-800">{color}</span>
                              {code && <span className="text-xs text-neutral-400 ml-2">{code}</span>}
                            </button>
                          </li>
                        ))}
                        {/* Allow typing a new color not in list */}
                        {matColor.trim() && !filteredColors.some(c => c.color.toLowerCase() === matColor.trim().toLowerCase()) && (
                          <li>
                            <button
                              type="button"
                              onMouseDown={e => { e.preventDefault(); selectColor(matColor.trim(), ''); }}
                              className="w-full flex items-center gap-2 px-4 py-2.5 text-left hover:bg-primary-50 transition-colors text-sm text-primary-600"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Use "<strong>{matColor.trim()}</strong>" as new colour</span>
                            </button>
                          </li>
                        )}
                      </ul>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-1.5">
                    Colour Code <span className="font-normal text-neutral-400 text-xs">(optional)</span>
                  </label>
                  <input
                    type="text" value={matColorCode}
                    onChange={e => setMatColorCode(e.target.value)}
                    placeholder="e.g. 549"
                    className="w-full px-4 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                  />
                </div>
              </div>

              {/* Roll rows */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-semibold text-neutral-700">Rolls</label>
                  {isCanvas && <span className="text-xs text-primary-600 font-medium">Canvas: fixed 50m per roll</span>}
                </div>

                <div className="space-y-2">
                  {rolls.map((roll, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      {/* Roll label */}
                      <span className="w-14 text-xs font-semibold text-neutral-500 flex-shrink-0">Roll {idx + 1}</span>

                      {/* Meters */}
                      <div className="flex-1">
                        <input
                          type="number" min="0.1" step="0.1"
                          value={roll.meters}
                          onChange={e => updateRoll(idx, 'meters', e.target.value)}
                          readOnly={isCanvas}
                          placeholder="Meters"
                          className={`w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 ${isCanvas ? 'bg-neutral-50 text-neutral-400' : ''}`}
                        />
                      </div>

                      {/* kg */}
                      <div className="flex-1">
                        <input
                          type="number" min="0" step="0.01"
                          value={roll.kg}
                          onChange={e => updateRoll(idx, 'kg', e.target.value)}
                          placeholder="kg (optional)"
                          className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                        />
                      </div>

                      {/* Remove row */}
                      {rolls.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRollRow(idx)}
                          className="p-1.5 rounded-lg text-neutral-300 hover:text-red-500 hover:bg-red-50 transition-all flex-shrink-0"
                        >
                          <Plus className="w-4 h-4 rotate-45" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Add Roll row button */}
                <button
                  type="button"
                  onClick={addRollRow}
                  className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-primary-600 hover:text-primary-700 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Roll
                </button>
              </div>

              {error && <p className="text-xs text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
            </div>

            {/* Modal footer */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-neutral-100">
              <button
                onClick={closeModal}
                className="px-5 py-2.5 text-sm font-medium text-neutral-600 hover:text-neutral-800 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-6 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-xl hover:bg-primary-700 disabled:opacity-50 transition-all shadow-sm"
              >
                {saving ? 'Saving...' : `Save / Done`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Transfer to Shop Tab ────────────────────────────────────────────────────

function TransferTab({ materialLots, pieceStock, onSuccess }) {
  const [mode, setMode] = useState('material');

  // Material filters
  const [matSearch, setMatSearch] = useState('');
  const [matFilterType, setMatFilterType] = useState('');
  const [matFilterColor, setMatFilterColor] = useState('');

  // Material selection
  const [selectedLotIds, setSelectedLotIds] = useState(new Set());
  const [matSaving, setMatSaving] = useState(false);
  const [matError, setMatError] = useState('');

  // Piece filters
  const [pcSearch, setPcSearch] = useState('');
  const [pcFilterCategory, setPcFilterCategory] = useState('');

  // Piece selection
  const [selectedPieces, setSelectedPieces] = useState({});
  const [pcSaving, setPcSaving] = useState(false);
  const [pcError, setPcError] = useState('');

  const warehouseLots = materialLots.filter(l => l.status === 'active');
  const warehousePieces = pieceStock.filter(ps => ps.quantity > 0);

  // Material filter options
  const matTypes = [...new Set(warehouseLots.map(l => l.product_name))].sort();
  const matColors = [...new Set(
    warehouseLots.filter(l => !matFilterType || l.product_name === matFilterType).map(l => l.color)
  )].sort();

  // Filtered lots
  const filteredLots = warehouseLots.filter(l => {
    const q = matSearch.trim().toLowerCase();
    if (q && !l.product_name.toLowerCase().includes(q) && !l.color.toLowerCase().includes(q) && !(l.color_code || '').toLowerCase().includes(q)) return false;
    if (matFilterType && l.product_name !== matFilterType) return false;
    if (matFilterColor && l.color !== matFilterColor) return false;
    return true;
  });

  // Piece filter options
  const pcCategories = [...new Set(warehousePieces.map(p => p.category).filter(Boolean))].sort();

  // Filtered pieces
  const filteredPieces = warehousePieces.filter(ps => {
    const q = pcSearch.trim().toLowerCase();
    if (q && !ps.product_name.toLowerCase().includes(q) && !(ps.color || '').toLowerCase().includes(q) && !(ps.category || '').toLowerCase().includes(q)) return false;
    if (pcFilterCategory && ps.category !== pcFilterCategory) return false;
    return true;
  });

  // Material toggles
  const toggleLot = (id) => {
    setSelectedLotIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };
  const allFilteredSelected = filteredLots.length > 0 && filteredLots.every(l => selectedLotIds.has(l.id));
  const toggleAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedLotIds(prev => {
        const next = new Set(prev);
        filteredLots.forEach(l => next.delete(l.id));
        return next;
      });
    } else {
      setSelectedLotIds(prev => {
        const next = new Set(prev);
        filteredLots.forEach(l => next.add(l.id));
        return next;
      });
    }
  };

  // Piece toggles
  const togglePiece = (productId) => {
    setSelectedPieces(prev => {
      const cur = prev[productId];
      if (cur?.checked) {
        const next = { ...prev };
        delete next[productId];
        return next;
      }
      return { ...prev, [productId]: { checked: true, qty: '' } };
    });
  };
  const setPieceQty = (productId, qty) => {
    setSelectedPieces(prev => ({ ...prev, [productId]: { ...prev[productId], qty } }));
  };
  const allFilteredPiecesSelected = filteredPieces.length > 0 && filteredPieces.every(ps => selectedPieces[ps.product_id]?.checked);
  const toggleAllFilteredPieces = () => {
    if (allFilteredPiecesSelected) {
      setSelectedPieces(prev => {
        const next = { ...prev };
        filteredPieces.forEach(ps => delete next[ps.product_id]);
        return next;
      });
    } else {
      setSelectedPieces(prev => {
        const next = { ...prev };
        filteredPieces.forEach(ps => {
          if (!next[ps.product_id]) next[ps.product_id] = { checked: true, qty: '' };
          else next[ps.product_id] = { ...next[ps.product_id], checked: true };
        });
        return next;
      });
    }
  };

  const handleTransferMaterials = async () => {
    setMatError('');
    if (selectedLotIds.size === 0) { setMatError('Select at least one roll.'); return; }
    const count = selectedLotIds.size;
    setMatSaving(true);
    try {
      for (const lotId of selectedLotIds) {
        const lot = warehouseLots.find(l => l.id === lotId);
        await createStockTransfer({ transfer_type: 'material', product_id: lot.product_id, material_lot_id: lotId });
      }
      setSelectedLotIds(new Set());
      onSuccess(`${count} roll${count > 1 ? 's' : ''} transferred to shop.`);
    } catch (err) {
      setMatError(err.response?.data?.error || 'Transfer failed.');
    } finally {
      setMatSaving(false);
    }
  };

  const handleTransferPieces = async () => {
    setPcError('');
    const entries = Object.entries(selectedPieces).filter(([, v]) => v.checked);
    if (entries.length === 0) { setPcError('Select at least one item.'); return; }
    for (const [productId, { qty }] of entries) {
      const ps = warehousePieces.find(p => String(p.product_id) === String(productId));
      if (!qty || Number(qty) <= 0) { setPcError(`Enter a quantity for ${ps?.product_name || 'an item'}.`); return; }
      if (Number(qty) > ps?.quantity) { setPcError(`Max ${ps.quantity} available for ${ps.product_name}.`); return; }
    }
    const count = entries.length;
    setPcSaving(true);
    try {
      for (const [productId, { qty }] of entries) {
        await createStockTransfer({ transfer_type: 'piece', product_id: Number(productId), quantity: Number(qty) });
      }
      setSelectedPieces({});
      onSuccess(`${count} item${count > 1 ? 's' : ''} transferred to shop.`);
    } catch (err) {
      setPcError(err.response?.data?.error || 'Transfer failed.');
    } finally {
      setPcSaving(false);
    }
  };

  const checkedPieceCount = Object.values(selectedPieces).filter(v => v.checked).length;

  return (
    <div className="max-w-3xl mx-auto">
      {/* Mode toggle */}
      <div className="flex gap-2 mb-5">
        {[['material', 'Material Rolls'], ['piece', 'Piece Items']].map(([v, label]) => (
          <button
            key={v}
            onClick={() => setMode(v)}
            className={`flex-1 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all ${
              mode === v
                ? 'border-primary-600 bg-primary-50 text-primary-700'
                : 'border-neutral-200 text-neutral-500 hover:border-neutral-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Direction indicator */}
      <div className="flex items-center justify-center gap-3 mb-5">
        <span className="px-3 py-1.5 bg-amber-50 text-amber-700 rounded-lg border border-amber-200 text-xs font-semibold">Warehouse</span>
        <ArrowRight className="w-4 h-4 text-neutral-400" />
        <span className="px-3 py-1.5 bg-green-50 text-green-700 rounded-lg border border-green-200 text-xs font-semibold">Shop</span>
      </div>

      {/* ── Material Rolls ── */}
      {mode === 'material' && (
        <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          {warehouseLots.length === 0 ? (
            <div className="px-5 py-10 text-center text-neutral-400 text-sm">No material rolls in warehouse.</div>
          ) : (
            <>
              {/* Search + filters */}
              <div className="flex flex-wrap gap-2 px-4 py-3 border-b border-neutral-200 bg-neutral-50">
                <input
                  type="text"
                  value={matSearch}
                  onChange={e => setMatSearch(e.target.value)}
                  placeholder="Search by name, colour, code..."
                  className="flex-1 min-w-[180px] px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
                <select
                  value={matFilterType}
                  onChange={e => { setMatFilterType(e.target.value); setMatFilterColor(''); }}
                  className="px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                >
                  <option value="">All Types</option>
                  {matTypes.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <select
                  value={matFilterColor}
                  onChange={e => setMatFilterColor(e.target.value)}
                  className="px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                >
                  <option value="">All Colours</option>
                  {matColors.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              {/* Select-all row */}
              <div className="flex items-center gap-3 px-5 py-2.5 border-b border-neutral-200 bg-neutral-50/60">
                <input
                  type="checkbox"
                  checked={allFilteredSelected}
                  onChange={toggleAllFiltered}
                  className="w-4 h-4 rounded accent-primary-600 cursor-pointer"
                />
                <span className="text-xs font-semibold text-neutral-500 flex-1">
                  {selectedLotIds.size > 0
                    ? `${selectedLotIds.size} roll${selectedLotIds.size !== 1 ? 's' : ''} selected (total)`
                    : `${filteredLots.length} of ${warehouseLots.length} roll${warehouseLots.length !== 1 ? 's' : ''} shown`}
                </span>
                {(matSearch || matFilterType || matFilterColor) && (
                  <button
                    onClick={() => { setMatSearch(''); setMatFilterType(''); setMatFilterColor(''); }}
                    className="text-xs text-neutral-400 hover:text-neutral-600 transition-colors"
                  >
                    Clear filters
                  </button>
                )}
              </div>

              {/* Roll rows */}
              <div className="max-h-[420px] overflow-y-auto">
                {filteredLots.length === 0 ? (
                  <div className="px-5 py-8 text-center text-neutral-400 text-sm">No rolls match your filters.</div>
                ) : (
                  filteredLots.map((lot) => {
                    const checked = selectedLotIds.has(lot.id);
                    return (
                      <label
                        key={lot.id}
                        className={`flex items-center gap-3 px-5 py-3.5 border-b border-neutral-100 last:border-b-0 cursor-pointer transition-colors ${
                          checked ? 'bg-primary-50' : 'hover:bg-neutral-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleLot(lot.id)}
                          className="w-4 h-4 rounded accent-primary-600 cursor-pointer flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-neutral-800">
                            {lot.product_name}
                            <span className="ml-2 text-xs font-normal text-neutral-500">
                              {lot.color}{lot.color_code ? ` (${lot.color_code})` : ''}
                            </span>
                          </p>
                          {lot.notes && <p className="text-xs text-neutral-400 mt-0.5">{lot.notes}</p>}
                        </div>
                        <span className="text-sm font-bold text-neutral-700 flex-shrink-0">{lot.remaining_meters}m</span>
                      </label>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              <div className="px-5 py-4 border-t border-neutral-200 bg-neutral-50">
                {matError && <p className="text-xs text-red-500 mb-3">{matError}</p>}
                <button
                  onClick={handleTransferMaterials}
                  disabled={matSaving || selectedLotIds.size === 0}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-xl disabled:opacity-40 transition-all"
                >
                  <ArrowRight className="w-4 h-4" />
                  {matSaving
                    ? 'Transferring...'
                    : selectedLotIds.size > 0
                      ? `Transfer ${selectedLotIds.size} Roll${selectedLotIds.size > 1 ? 's' : ''} to Shop`
                      : 'Select rolls to transfer'}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Piece Items ── */}
      {mode === 'piece' && (
        <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          {warehousePieces.length === 0 ? (
            <div className="px-5 py-10 text-center text-neutral-400 text-sm">No piece stock in warehouse.</div>
          ) : (
            <>
              {/* Search + filters */}
              <div className="flex flex-wrap gap-2 px-4 py-3 border-b border-neutral-200 bg-neutral-50">
                <input
                  type="text"
                  value={pcSearch}
                  onChange={e => setPcSearch(e.target.value)}
                  placeholder="Search by name, colour..."
                  className="flex-1 min-w-[180px] px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
                <select
                  value={pcFilterCategory}
                  onChange={e => setPcFilterCategory(e.target.value)}
                  className="px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                >
                  <option value="">All Categories</option>
                  {pcCategories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              {/* Select-all row */}
              <div className="flex items-center gap-3 px-5 py-2.5 border-b border-neutral-200 bg-neutral-50/60">
                <input
                  type="checkbox"
                  checked={allFilteredPiecesSelected}
                  onChange={toggleAllFilteredPieces}
                  className="w-4 h-4 rounded accent-primary-600 cursor-pointer"
                />
                <span className="text-xs font-semibold text-neutral-500 flex-1">
                  {checkedPieceCount > 0
                    ? `${checkedPieceCount} item${checkedPieceCount !== 1 ? 's' : ''} selected (total)`
                    : `${filteredPieces.length} of ${warehousePieces.length} item${warehousePieces.length !== 1 ? 's' : ''} shown`}
                </span>
                <span className="text-xs font-semibold text-neutral-400 w-28 text-right">Qty to Transfer</span>
                {(pcSearch || pcFilterCategory) && (
                  <button
                    onClick={() => { setPcSearch(''); setPcFilterCategory(''); }}
                    className="text-xs text-neutral-400 hover:text-neutral-600 transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Piece rows */}
              <div className="max-h-[420px] overflow-y-auto">
                {filteredPieces.length === 0 ? (
                  <div className="px-5 py-8 text-center text-neutral-400 text-sm">No items match your filters.</div>
                ) : (
                  filteredPieces.map((ps) => {
                    const sel = selectedPieces[ps.product_id];
                    const checked = !!sel?.checked;
                    return (
                      <div
                        key={ps.id}
                        className={`flex items-center gap-3 px-5 py-3.5 border-b border-neutral-100 last:border-b-0 transition-colors ${
                          checked ? 'bg-primary-50' : 'hover:bg-neutral-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePiece(ps.product_id)}
                          className="w-4 h-4 rounded accent-primary-600 cursor-pointer flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0 cursor-pointer" onClick={() => togglePiece(ps.product_id)}>
                          <p className="text-sm font-semibold text-neutral-800">
                            {ps.product_name}
                            {ps.color && <span className="ml-2 text-xs font-normal text-neutral-500">{ps.color}</span>}
                          </p>
                          <p className="text-xs text-neutral-400 mt-0.5">{ps.category} · {ps.quantity} {ps.unit || 'pcs'} in warehouse</p>
                        </div>
                        <input
                          type="number"
                          min="1"
                          max={ps.quantity}
                          step="1"
                          value={sel?.qty || ''}
                          onChange={e => setPieceQty(ps.product_id, e.target.value)}
                          onFocus={() => !checked && togglePiece(ps.product_id)}
                          placeholder={`max ${ps.quantity}`}
                          className={`w-28 px-3 py-1.5 border rounded-lg text-sm text-right focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 transition-all ${
                            checked ? 'border-primary-300 bg-white' : 'border-neutral-200 bg-neutral-50 text-neutral-300'
                          }`}
                        />
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              <div className="px-5 py-4 border-t border-neutral-200 bg-neutral-50">
                {pcError && <p className="text-xs text-red-500 mb-3">{pcError}</p>}
                <button
                  onClick={handleTransferPieces}
                  disabled={pcSaving || checkedPieceCount === 0}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-xl disabled:opacity-40 transition-all"
                >
                  <ArrowRight className="w-4 h-4" />
                  {pcSaving
                    ? 'Transferring...'
                    : checkedPieceCount > 0
                      ? `Transfer ${checkedPieceCount} Item${checkedPieceCount > 1 ? 's' : ''} to Shop`
                      : 'Select items to transfer'}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Activity Log Tab ────────────────────────────────────────────────────────

function ActivityTab({ transfers, loading }) {
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin w-6 h-6 border-2 border-primary-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  const filtered = transfers.filter(t => {
    const q = search.trim().toLowerCase();
    if (q && !t.product_name?.toLowerCase().includes(q) && !(t.color || '').toLowerCase().includes(q) && !(t.notes || '').toLowerCase().includes(q)) return false;
    if (filterType && t.transfer_type !== filterType) return false;
    if (filterFrom && new Date(t.transferred_at) < new Date(filterFrom)) return false;
    if (filterTo && new Date(t.transferred_at) > new Date(filterTo + 'T23:59:59')) return false;
    return true;
  });

  const hasFilters = search || filterType || filterFrom || filterTo;
  const clearFilters = () => { setSearch(''); setFilterType(''); setFilterFrom(''); setFilterTo(''); };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-heading font-bold text-neutral-800 text-sm">Transfer History (Warehouse → Shop)</h3>
        {hasFilters && (
          <button onClick={clearFilters} className="text-xs text-neutral-400 hover:text-neutral-600 transition-colors">
            Clear filters
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search product, colour, notes..."
          className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-neutral-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
        />
        <select
          value={filterType}
          onChange={e => setFilterType(e.target.value)}
          className="px-3 py-2 text-sm border border-neutral-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
        >
          <option value="">All Types</option>
          <option value="material">Roll</option>
          <option value="piece">Pieces</option>
        </select>
        <input
          type="date"
          value={filterFrom}
          onChange={e => setFilterFrom(e.target.value)}
          className="px-3 py-2 text-sm border border-neutral-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
        />
        <input
          type="date"
          value={filterTo}
          onChange={e => setFilterTo(e.target.value)}
          className="px-3 py-2 text-sm border border-neutral-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
        />
      </div>

      {/* Results count */}
      <p className="text-xs text-neutral-400">
        {hasFilters ? `${filtered.length} of ${transfers.length} records` : `${transfers.length} record${transfers.length !== 1 ? 's' : ''}`}
      </p>

      {filtered.length === 0 ? (
        <div className="text-center py-12 text-neutral-400 text-sm bg-white rounded-xl border border-neutral-200">
          {transfers.length === 0 ? 'No transfer activity yet.' : 'No records match your filters.'}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200">
                <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Date</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Product</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Color</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Type</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Qty</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">By</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Notes</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t, i) => (
                <tr key={t.id} className={i % 2 === 0 ? 'bg-white' : 'bg-neutral-50/50'}>
                  <td className="px-4 py-3 text-neutral-500 text-xs whitespace-nowrap">{formatDateTime(t.transferred_at)}</td>
                  <td className="px-4 py-3 font-medium text-neutral-800">{t.product_name}</td>
                  <td className="px-4 py-3 text-neutral-500">{t.color || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      t.transfer_type === 'material'
                        ? 'bg-primary-50 text-primary-600'
                        : 'bg-amber-50 text-amber-700'
                    }`}>
                      {t.transfer_type === 'material' ? 'Roll' : 'Pieces'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-neutral-800">
                    {t.quantity}{t.transfer_type === 'material' ? 'm' : ' pcs'}
                  </td>
                  <td className="px-4 py-3 text-neutral-500 text-xs">{t.performed_by}</td>
                  <td className="px-4 py-3 text-neutral-400 text-xs">{t.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Main WarehouseView ──────────────────────────────────────────────────────

export default function WarehouseView({ currentUser }) {
  const [activeTab, setActiveTab] = useState('stock');
  const [products, setProducts] = useState([]);
  const [materialLots, setMaterialLots] = useState([]);
  const [allMaterialLots, setAllMaterialLots] = useState([]); // every lot ever (for color history)
  const [pieceStock, setPieceStock] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  useEffect(() => {
    // Spinner only on initial mount
    loadAll().finally(() => setLoading(false));
  }, []);

  // Silent refresh — no full-page spinner
  const loadAll = async () => {
    try {
      const [prods, lots, allLots, pieces, xfers] = await Promise.all([
        getProducts(),
        getMaterialLots({ location: 'warehouse' }),
        getMaterialLots({}),
        getPieceStock({ location: 'warehouse' }),
        getStockTransfers(),
      ]);
      setProducts(prods);
      setMaterialLots(lots);
      setAllMaterialLots(allLots);
      setPieceStock(pieces);
      setTransfers(xfers);
    } catch (err) {
      console.error('Failed to load warehouse data:', err);
    }
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const handleSuccess = (msg) => {
    showToast(msg);
    loadAll();
  };

  const TABS = [
    ['stock', 'Warehouse Stock'],
    ['receive', 'Receive Stock'],
    ['transfer', 'Transfer to Shop'],
    ['activity', 'Activity Log'],
  ];

  return (
    <div className="h-full flex flex-col bg-neutral-50">
      <TabBar tabs={TABS} active={activeTab} onSelect={setActiveTab} />

      <div className="flex-1 overflow-y-auto p-6">
        {activeTab === 'stock' && (
          <StockTab
            materialLots={materialLots}
            pieceStock={pieceStock}
            loading={loading}
            onRefresh={loadAll}
          />
        )}
        {activeTab === 'receive' && (
          <ReceiveTab
            products={products}
            materialLots={materialLots}
            allMaterialLots={allMaterialLots}
            onSuccess={handleSuccess}
            currentUser={currentUser}
          />
        )}
        {activeTab === 'transfer' && (
          <TransferTab
            materialLots={materialLots}
            pieceStock={pieceStock}
            onSuccess={handleSuccess}
          />
        )}
        {activeTab === 'activity' && (
          <ActivityTab transfers={transfers} loading={loading} />
        )}
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 px-5 py-3 bg-secondary-500 text-white text-sm font-semibold rounded-xl shadow-lg z-50 transition-all">
          {toast}
        </div>
      )}
    </div>
  );
}
