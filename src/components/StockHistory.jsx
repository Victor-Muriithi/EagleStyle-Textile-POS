import React, { useState } from 'react';
import { ChevronDown, Trash2 } from 'lucide-react';
import { getStockAdditions, deleteStockAddition } from '../utils/api';

const fmtDate = (d) => {
  if (!d) return '—';
  return new Date(d + 'T00:00:00').toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' });
};

// Inline expandable history for a single variant / color row.
// Renders as a <tr> pair: the trigger row (passed as children) + an expanded detail row.
export default function VariantHistory({
  product,
  variant,       // variant object (has .id, .color, .size, .unit)
  isMaterial,
  colSpan,
  children,      // the original <tr> content
  onLotsRefresh, // callback(productId) to refresh material lots cache
  onStockRefresh, // callback() to reload products list
}) {
  const [open, setOpen]         = useState(false);
  const [loading, setLoading]   = useState(false);
  const [records, setRecords]   = useState([]);
  const [confirm, setConfirm]   = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const opts = isMaterial
        ? { color: variant.color }
        : { variant_id: variant.id };
      setRecords(await getStockAdditions(product.id, opts));
    } catch { setRecords([]); }
    finally { setLoading(false); }
  };

  const toggle = () => {
    if (!open) load();
    setOpen(p => !p);
  };

  const handleDelete = async () => {
    if (!confirm) return;
    setDeleting(true);
    try {
      await deleteStockAddition(confirm);
      const opts = isMaterial ? { color: variant.color } : { variant_id: variant.id };
      setRecords(await getStockAdditions(product.id, opts));
      if (isMaterial && onLotsRefresh) onLotsRefresh(product.id);
      if (onStockRefresh) onStockRefresh();
    } catch (e) { console.error(e); }
    finally { setDeleting(false); setConfirm(null); }
  };

  return (
    <>
      {/* Original variant row — with expand chevron appended */}
      <tr
        className="border-t border-neutral-100 hover:bg-white transition-colors cursor-pointer select-none"
        onClick={toggle}
      >
        {children}
        {/* Expand chevron cell */}
        <td className="pr-3 py-2.5 w-6">
          <ChevronDown className={`w-3.5 h-3.5 text-neutral-300 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </td>
      </tr>

      {/* Expanded history row */}
      {open && (
        <tr className="bg-neutral-50/80">
          <td colSpan={colSpan + 1} className="px-16 py-2 pb-3">
            {loading ? (
              <div className="flex items-center gap-2 py-2">
                <div className="animate-spin w-3.5 h-3.5 border-2 border-primary-600 border-t-transparent rounded-full" />
                <span className="text-xs text-neutral-400">Loading…</span>
              </div>
            ) : records.length === 0 ? (
              <p className="text-xs text-neutral-400 italic py-1">No stock additions recorded.</p>
            ) : (
              <div className="space-y-1 pt-1">
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1.5">
                  Stock added — {variant.color || 'all'}
                </p>
                {records.map(r => (
                  <div key={r.id}
                    className="flex items-center gap-3 px-3 py-1.5 bg-white border border-neutral-100 rounded-lg"
                  >
                    {/* Date */}
                    <span className="text-[11px] text-neutral-400 w-24 flex-shrink-0">{fmtDate(r.addition_date)}</span>

                    {/* Quantity */}
                    <span className="text-xs font-bold text-secondary-600 flex-shrink-0">
                      +{Number(r.quantity).toLocaleString('en-KE', { maximumFractionDigits: 2 })} {r.unit}
                    </span>

                    {/* Converted meters for fleece */}
                    {r.converted_meters != null && (
                      <span className="text-[11px] text-neutral-400 flex-shrink-0">
                        → {Number(r.converted_meters).toFixed(1)} m
                      </span>
                    )}

                    {/* Notes */}
                    {r.notes && (
                      <span className="text-[11px] text-neutral-400 italic truncate flex-1">{r.notes}</span>
                    )}

                    <div className="flex-1" />

                    {/* Delete */}
                    <button
                      onClick={e => { e.stopPropagation(); setConfirm(r.id); }}
                      className="p-1 rounded text-neutral-300 hover:text-danger-500 hover:bg-danger-500/10 transition-all flex-shrink-0"
                      title="Delete this entry"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </td>
        </tr>
      )}

      {/* Delete confirm modal */}
      {confirm && (
        <tr>
          <td colSpan={colSpan + 1} className="p-0">
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6" onClick={e => e.stopPropagation()}>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-danger-500/10 flex items-center justify-center flex-shrink-0">
                    <Trash2 className="w-5 h-5 text-danger-500" />
                  </div>
                  <div>
                    <h3 className="font-heading font-bold text-neutral-800">Delete this entry?</h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {isMaterial
                        ? 'This roll/lot will be removed from inventory.'
                        : 'This quantity will be subtracted from current stock.'}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 mt-4">
                  <button onClick={() => setConfirm(null)} disabled={deleting}
                    className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60">
                    Cancel
                  </button>
                  <button onClick={handleDelete} disabled={deleting}
                    className="flex-1 py-2.5 bg-danger-500 text-white font-semibold rounded-xl hover:bg-danger-600 disabled:opacity-60 transition-all">
                    {deleting ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
