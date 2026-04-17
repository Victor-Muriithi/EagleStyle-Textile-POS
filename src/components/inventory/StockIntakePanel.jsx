import React, { useState } from 'react';
import { Plus, Package } from 'lucide-react';
import { createMaterialLot, receivePieceStock } from '../../utils/api';

const MATERIAL_LOCATIONS = ['shop', 'warehouse'];

export default function StockIntakePanel({ products, onSuccess, currentUser }) {
  const [mode, setMode] = useState('material'); // 'material' | 'piece'

  // Material form
  const [matProductId, setMatProductId] = useState('');
  const [matColor, setMatColor] = useState('');
  const [matKgWeight, setMatKgWeight] = useState('');
  const [matLength, setMatLength] = useState('');
  const [matPrice, setMatPrice] = useState('');
  const [matLocation, setMatLocation] = useState('shop');
  const [matNotes, setMatNotes] = useState('');
  const [matSaving, setMatSaving] = useState(false);
  const [matError, setMatError] = useState('');

  // Piece form
  const [pcProductId, setPcProductId] = useState('');
  const [pcQty, setPcQty] = useState('');
  const [pcLocation, setPcLocation] = useState('shop');
  const [pcNotes, setPcNotes] = useState('');
  const [pcSaving, setPcSaving] = useState(false);
  const [pcError, setPcError] = useState('');

  const materialProducts = products.filter(p => p.is_material === 1 || p.is_material === '1');
  const pieceProducts = products.filter(p => !p.is_material || p.is_material === 0 || p.is_material === '0');

  const selectedMaterial = materialProducts.find(p => String(p.id) === String(matProductId));
  const isCanvas = selectedMaterial?.name === 'Canvas';
  const isFleece = selectedMaterial?.name?.toLowerCase().includes('fleece');

  // Auto-fill 50m for canvas; clear kg when switching away from Fleece
  const handleMatProductChange = (id) => {
    setMatProductId(id);
    const p = materialProducts.find(px => String(px.id) === String(id));
    if (p?.name === 'Canvas') setMatLength('50');
    else if (isCanvas) setMatLength('');
    if (!p?.name?.toLowerCase().includes('fleece')) setMatKgWeight('');
  };

  const handleSaveMaterial = async (e) => {
    e.preventDefault();
    setMatError('');
    if (!matProductId || !matColor.trim() || !matLength || !matPrice) {
      setMatError('All fields are required.');
      return;
    }
    setMatSaving(true);
    try {
      await createMaterialLot({
        product_id: Number(matProductId),
        color: matColor.trim(),
        length_meters: Number(matLength),
        price_per_meter: Number(matPrice),
        location: matLocation,
        notes: matNotes.trim() || null,
      });
      setMatProductId(''); setMatColor(''); setMatKgWeight(''); setMatLength(''); setMatPrice('');
      setMatLocation('shop'); setMatNotes('');
      onSuccess('Material lot added successfully.');
    } catch (err) {
      setMatError(err.response?.data?.error || 'Failed to save lot.');
    } finally {
      setMatSaving(false);
    }
  };

  const handleSavePiece = async (e) => {
    e.preventDefault();
    setPcError('');
    if (!pcProductId || !pcQty || Number(pcQty) <= 0) {
      setPcError('Product and quantity are required.');
      return;
    }
    setPcSaving(true);
    try {
      await receivePieceStock({
        product_id: Number(pcProductId),
        location: pcLocation,
        quantity: Number(pcQty),
        performed_by: currentUser?.username || 'admin',
      });
      setPcProductId(''); setPcQty(''); setPcLocation('shop'); setPcNotes('');
      onSuccess('Stock received successfully.');
    } catch (err) {
      setPcError(err.response?.data?.error || 'Failed to receive stock.');
    } finally {
      setPcSaving(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto">
      {/* Mode selector */}
      <div className="flex gap-2 mb-6">
        {[['material', 'Receive Material'], ['piece', 'Receive Pieces']].map(([v, label]) => (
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

      {/* Material intake form */}
      {mode === 'material' && (
        <form onSubmit={handleSaveMaterial} className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
          <h3 className="font-heading font-bold text-neutral-800 text-base flex items-center gap-2">
            <Package className="w-4 h-4 text-primary-600" /> Receive Material Lot
          </h3>

          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">Material Type *</label>
            <select
              value={matProductId}
              onChange={e => handleMatProductChange(e.target.value)}
              className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
            >
              <option value="">Select material type...</option>
              {materialProducts.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div className={isFleece ? 'grid grid-cols-2 gap-3' : ''}>
            {isFleece && (
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Weight (kg) <span className="font-normal text-neutral-400">→ auto-fills meters</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={matKgWeight}
                  onChange={e => {
                    const kg = e.target.value;
                    setMatKgWeight(kg);
                    if (kg !== '' && !isNaN(Number(kg))) {
                      setMatLength((Number(kg) * 1.62).toFixed(1));
                    }
                  }}
                  placeholder="e.g. 24.5"
                  className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">
                Length (meters) * {isCanvas && <span className="text-primary-600 font-normal">fixed 50m</span>}
              </label>
              <input
                type="number"
                min="0.1"
                step="0.1"
                value={matLength}
                onChange={e => setMatLength(e.target.value)}
                readOnly={isCanvas}
                placeholder="e.g. 39.7"
                className={`w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 ${isCanvas ? 'bg-neutral-50 text-neutral-400' : ''}`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">Color *</label>
            <input
              type="text"
              value={matColor}
              onChange={e => setMatColor(e.target.value)}
              placeholder="e.g. Red, Navy Blue..."
              className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">Price per Meter (Ksh) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={matPrice}
                onChange={e => setMatPrice(e.target.value)}
                placeholder="e.g. 150"
                className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">Receive Into</label>
              <select
                value={matLocation}
                onChange={e => setMatLocation(e.target.value)}
                className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
              >
                {MATERIAL_LOCATIONS.map(l => (
                  <option key={l} value={l}>{l.charAt(0).toUpperCase() + l.slice(1)}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">Notes</label>
            <input
              type="text"
              value={matNotes}
              onChange={e => setMatNotes(e.target.value)}
              placeholder="Optional notes..."
              className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
            />
          </div>

          {matError && <p className="text-xs text-red-500 bg-red-50 px-3 py-2 rounded-lg">{matError}</p>}
          <button
            type="submit"
            disabled={matSaving}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold rounded-xl disabled:opacity-50 transition-all"
          >
            <Plus className="w-4 h-4" />
            {matSaving ? 'Saving...' : 'Add Lot'}
          </button>
        </form>
      )}

      {/* Piece intake form */}
      {mode === 'piece' && (
        <form onSubmit={handleSavePiece} className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
          <h3 className="font-heading font-bold text-neutral-800 text-base flex items-center gap-2">
            <Package className="w-4 h-4 text-primary-600" /> Receive Piece Items
          </h3>

          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">Product *</label>
            <select
              value={pcProductId}
              onChange={e => setPcProductId(e.target.value)}
              className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
            >
              <option value="">Select product...</option>
              {pieceProducts.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name}{p.color ? ` — ${p.color}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">Quantity *</label>
              <input
                type="number"
                min="1"
                step="1"
                value={pcQty}
                onChange={e => setPcQty(e.target.value)}
                placeholder="e.g. 50"
                className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">Receive Into</label>
              <select
                value={pcLocation}
                onChange={e => setPcLocation(e.target.value)}
                className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
              >
                <option value="shop">Shop</option>
                <option value="warehouse">Warehouse</option>
              </select>
            </div>
          </div>

          {pcError && <p className="text-xs text-red-500 bg-red-50 px-3 py-2 rounded-lg">{pcError}</p>}
          <button
            type="submit"
            disabled={pcSaving}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold rounded-xl disabled:opacity-50 transition-all"
          >
            <Plus className="w-4 h-4" />
            {pcSaving ? 'Saving...' : 'Receive Stock'}
          </button>
        </form>
      )}
    </div>
  );
}
