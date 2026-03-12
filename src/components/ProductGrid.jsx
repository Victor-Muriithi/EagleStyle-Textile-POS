import React, { useMemo } from 'react';
import { Plus, Search } from 'lucide-react';
import { formatCurrency } from '../utils/formatter';

export default function ProductGrid({ products, searchQuery, onAddToCart }) {
  const filteredProducts = useMemo(() => {
    if (!searchQuery) return products;
    const q = searchQuery.toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.color && p.color.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q))
    );
  }, [products, searchQuery]);

  // Group by category
  const grouped = useMemo(() => {
    const groups = {};
    filteredProducts.forEach((p) => {
      const cat = p.category || 'Other';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(p);
    });
    return groups;
  }, [filteredProducts]);

  if (filteredProducts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-neutral-400">
        <Search className="w-12 h-12 mb-3" />
        <p className="text-lg font-medium">No products found</p>
        <p className="text-sm">Try adjusting your search</p>
      </div>
    );
  }

  return (
    <div className="page-enter">
      {Object.entries(grouped).map(([category, items]) => (
        <div key={category} className="mb-6">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-3 px-1">
            {category}
          </h3>
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
            {items.map((product) => (
              <button
                key={product.id}
                onClick={() => onAddToCart(product)}
                disabled={product.stock_quantity <= 0}
                className={`group relative bg-white border border-neutral-200 rounded-lg p-2 text-left card-hover ${
                  product.stock_quantity <= 0
                    ? 'opacity-50 cursor-not-allowed'
                    : 'hover:border-primary-600 cursor-pointer'
                }`}
                id={`product-${product.id}`}
              >
                {/* Color swatch */}
                <div className="w-full h-8 rounded-md bg-gradient-to-br from-neutral-100 to-neutral-50 mb-2 flex items-center justify-center">
                  <div
                    className="w-5 h-5 rounded-full border-2 border-white shadow-sm"
                    style={{
                      backgroundColor: getColorHex(product.color),
                    }}
                  />
                </div>

                {/* Info */}
                <p className="text-xs font-semibold text-neutral-800 truncate">{product.name}</p>
                <p className="text-xs text-neutral-400 mt-0.5">{product.sku}</p>
                {product.color && (
                  <p className="text-xs text-neutral-400">{product.color}</p>
                )}

                {/* Price & Stock */}
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs font-bold text-secondary-500">
                    {formatCurrency(product.price)}
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      product.stock_quantity <= 0
                        ? 'text-danger-500'
                        : product.stock_quantity <= 10
                        ? 'text-warning-500'
                        : 'text-neutral-400'
                    }`}
                  >
                    {product.stock_quantity <= 0 ? 'Out' : `${product.stock_quantity} left`}
                  </span>
                </div>

                {/* Quick add button */}
                {product.stock_quantity > 0 && (
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="w-5 h-5 rounded-full bg-primary-600 text-white flex items-center justify-center shadow-btn-primary">
                      <Plus className="w-3 h-3" />
                    </div>
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function getColorHex(colorName) {
  if (!colorName) return '#9CA3AF';
  const c = colorName.toLowerCase();
  const map = {
    white: '#F9FAFB',
    black: '#1F2937',
    red: '#EF4444',
    blue: '#3B82F6',
    'royal blue': '#2563EB',
    green: '#10B981',
    navy: '#1E3A8A',
    'd.navy': '#1E3A8A',
    'sky blue': '#38BDF8',
    yellow: '#F59E0B',
    maroon: '#881337',
    beige: '#D2B48C',
    natural: '#DEB887',
  };
  for (const [key, hex] of Object.entries(map)) {
    if (c.includes(key)) return hex;
  }
  return '#9CA3AF';
}
