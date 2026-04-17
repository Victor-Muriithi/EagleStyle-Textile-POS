import React, { useState } from 'react';
import { ArrowRight, Package } from 'lucide-react';
import { createStockTransfer } from '../../utils/api';

export default function TransfersPanel({ products, materialLots, pieceStock, onSuccess }) {
  const [mode, setMode] = useState('material'); // 'material' | 'piece'

  // Material transfer
  const [matLotId, setMatLotId] = useState('');
  const [matSaving, setMatSaving] = useState(false);
  const [matError, setMatError] = useState('');
  const [matNotes, setMatNotes] = useState('');

  // Piece transfer
  const [pcProductId, setPcProductId] = useState('');
  const [pcQty, setPcQty] = useState('');
  const [pcNotes, setPcNotes] = useState('');
  const [pcSaving, setPcSaving] = useState(false);
  const [pcError, setPcError] = useState('');

  const warehouseLots = materialLots.filter(l => l.location === 'warehouse' && l.status === 'active');
  const warehousePieces = pieceStock.filter(ps => ps.location === 'warehouse' && ps.quantity > 0);

  const selectedLot = warehouseLots.find(l => String(l.id) === String(matLotId));
  const selectedPc = warehousePieces.find(ps => String(ps.product_id) === String(pcProductId));

  const handleTransferMaterial = async (e) => {
    e.preventDefault();
    setMatError('');
    if (!matLotId) { setMatError('Select a lot to transfer.'); return; }
    setMatSaving(true);
    try {
      await createStockTransfer({
        transfer_type: 'material',
        product_id: selectedLot.product_id,
        material_lot_id: Number(matLotId),
        notes: matNotes.trim() || null,
      });
      setMatLotId(''); setMatNotes('');
      onSuccess('Material lot transferred to shop.');
    } catch (err) {
      setMatError(err.response?.data?.error || 'Transfer failed.');
    } finally {
      setMatSaving(false);
    }
  };

  const handleTransferPiece = async (e) => {
    e.preventDefault();
    setPcError('');
    if (!pcProductId || !pcQty || Number(pcQty) <= 0) {
      setPcError('Product and quantity required.');
      return;
    }
    if (selectedPc && Number(pcQty) > selectedPc.quantity) {
      setPcError(`Only ${selectedPc.quantity} available in warehouse.`);
      return;
    }
    setPcSaving(true);
    try {
      await createStockTransfer({
        transfer_type: 'piece',
        product_id: Number(pcProductId),
        quantity: Number(pcQty),
        notes: pcNotes.trim() || null,
      });
      setPcProductId(''); setPcQty(''); setPcNotes('');
      onSuccess('Pieces transferred to shop.');
    } catch (err) {
      setPcError(err.response?.data?.error || 'Transfer failed.');
    } finally {
      setPcSaving(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto">
      {/* Mode selector */}
      <div className="flex gap-2 mb-6">
        {[['material', 'Material Lot'], ['piece', 'Piece Items']].map(([v, label]) => (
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

      <div className="flex items-center justify-center gap-3 mb-5 text-sm text-neutral-400 font-medium">
        <span className="px-3 py-1.5 bg-amber-50 text-amber-700 rounded-lg border border-amber-200 text-xs font-semibold">Warehouse</span>
        <ArrowRight className="w-4 h-4" />
        <span className="px-3 py-1.5 bg-green-50 text-green-700 rounded-lg border border-green-200 text-xs font-semibold">Shop</span>
      </div>

      {/* Material lot transfer */}
      {mode === 'material' && (
        <form onSubmit={handleTransferMaterial} className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
          <h3 className="font-heading font-bold text-neutral-800 text-base flex items-center gap-2">
            <Package className="w-4 h-4 text-amber-500" /> Transfer Material Lot
          </h3>

          {warehouseLots.length === 0 ? (
            <p className="text-sm text-neutral-400 text-center py-4">No material lots in warehouse.</p>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">Select Warehouse Lot *</label>
                <select
                  value={matLotId}
                  onChange={e => setMatLotId(e.target.value)}
                  className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                >
                  <option value="">Choose a lot...</option>
                  {warehouseLots.map(l => (
                    <option key={l.id} value={l.id}>
                      {l.product_name} — {l.color} — {l.remaining_meters}m remaining
                    </option>
                  ))}
                </select>
              </div>

              {selectedLot && (
                <div className="bg-neutral-50 rounded-xl p-3 text-xs text-neutral-500 space-y-1">
                  <p><span className="font-semibold text-neutral-700">Type:</span> {selectedLot.product_name}</p>
                  <p><span className="font-semibold text-neutral-700">Color:</span> {selectedLot.color}</p>
                  <p><span className="font-semibold text-neutral-700">Original Length:</span> {selectedLot.length_meters}m</p>
                  <p><span className="font-semibold text-neutral-700">Remaining:</span> {selectedLot.remaining_meters}m</p>
                  <p><span className="font-semibold text-neutral-700">Price/m:</span> Ksh {selectedLot.price_per_meter}</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">Notes</label>
                <input
                  type="text"
                  value={matNotes}
                  onChange={e => setMatNotes(e.target.value)}
                  placeholder="Optional..."
                  className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
              </div>

              {matError && <p className="text-xs text-red-500 bg-red-50 px-3 py-2 rounded-lg">{matError}</p>}
              <button
                type="submit"
                disabled={matSaving || !matLotId}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-xl disabled:opacity-50 transition-all"
              >
                <ArrowRight className="w-4 h-4" />
                {matSaving ? 'Transferring...' : 'Transfer to Shop'}
              </button>
            </>
          )}
        </form>
      )}

      {/* Piece transfer */}
      {mode === 'piece' && (
        <form onSubmit={handleTransferPiece} className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
          <h3 className="font-heading font-bold text-neutral-800 text-base flex items-center gap-2">
            <Package className="w-4 h-4 text-amber-500" /> Transfer Piece Items
          </h3>

          {warehousePieces.length === 0 ? (
            <p className="text-sm text-neutral-400 text-center py-4">No piece stock in warehouse.</p>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">Product *</label>
                <select
                  value={pcProductId}
                  onChange={e => setPcProductId(e.target.value)}
                  className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                >
                  <option value="">Choose product...</option>
                  {warehousePieces.map(ps => (
                    <option key={ps.product_id} value={ps.product_id}>
                      {ps.product_name}{ps.color ? ` — ${ps.color}` : ''} ({ps.quantity} in warehouse)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Quantity to Transfer *
                  {selectedPc && <span className="ml-1 font-normal text-neutral-400">(max {selectedPc.quantity})</span>}
                </label>
                <input
                  type="number"
                  min="1"
                  max={selectedPc?.quantity}
                  step="1"
                  value={pcQty}
                  onChange={e => setPcQty(e.target.value)}
                  placeholder="Enter quantity..."
                  className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">Notes</label>
                <input
                  type="text"
                  value={pcNotes}
                  onChange={e => setPcNotes(e.target.value)}
                  placeholder="Optional..."
                  className="w-full px-3 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
              </div>

              {pcError && <p className="text-xs text-red-500 bg-red-50 px-3 py-2 rounded-lg">{pcError}</p>}
              <button
                type="submit"
                disabled={pcSaving}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-xl disabled:opacity-50 transition-all"
              >
                <ArrowRight className="w-4 h-4" />
                {pcSaving ? 'Transferring...' : 'Transfer to Shop'}
              </button>
            </>
          )}
        </form>
      )}
    </div>
  );
}
