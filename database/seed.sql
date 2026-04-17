-- ═══════════════════════════════════════════════════════════════════════════
-- Eagle Style School Wear Ltd — Seed Data
-- All prices in KSh (Kenyan Shillings)
-- ═══════════════════════════════════════════════════════════════════════════

-- ── Sewing Thread (6 colors) — KSh 65/pc, roll of 44m @ KSh 350 ──────────
INSERT OR IGNORE INTO products (name, sku, category, subcategory, color, price, stock_quantity, unit) VALUES
  ('Sewing Thread', 'ST-WHT-001',    'Sewing Thread', 'Thread', 'White',         65, 0, 'pcs'),
  ('Sewing Thread', 'ST-RBL549-002', 'Sewing Thread', 'Thread', 'Royal Blue-549',65, 0, 'pcs'),
  ('Sewing Thread', 'ST-RED112-003', 'Sewing Thread', 'Thread', 'Red-112',       65, 0, 'pcs'),
  ('Sewing Thread', 'ST-BLK-005',    'Sewing Thread', 'Thread', 'Black',         65, 0, 'pcs'),
  ('Sewing Thread', 'ST-DNV599-006', 'Sewing Thread', 'Thread', 'Navy-599',      65, 0, 'pcs'),
  ('Sewing Thread', 'ST-GRN220-007', 'Sewing Thread', 'Thread', 'Green-220',     65, 0, 'pcs');

-- ── Embroidery Thread (5 colors) — KSh 290/pc, packet @ KSh 720 ──────────
INSERT OR IGNORE INTO products (name, sku, category, subcategory, color, price, stock_quantity, unit) VALUES
  ('Embroidery Thread', 'ET-BLK-008',     'Embroidery Thread', 'Thread', 'Black',          290, 0, 'pcs'),
  ('Embroidery Thread', 'ET-RED563-009',  'Embroidery Thread', 'Thread', 'Red-563',        290, 0, 'pcs'),
  ('Embroidery Thread', 'ET-RBL693-010',  'Embroidery Thread', 'Thread', 'Royal Blue-693', 290, 0, 'pcs'),
  ('Embroidery Thread', 'ET-YLW521-011',  'Embroidery Thread', 'Thread', 'Yellow-521',     290, 0, 'pcs'),
  ('Embroidery Thread', 'ET-WHTB242-012', 'Embroidery Thread', 'Thread', 'White-B242',     290, 0, 'pcs');

-- ── Fleece Jacket Zips (3 colors) — KSh 20/pc ────────────────────────────
INSERT OR IGNORE INTO products (name, sku, category, subcategory, color, price, stock_quantity, unit) VALUES
  ('Fleece Jacket Zip', 'FZ-MRN-018', 'Zips', 'Accessories', 'Maroon', 20, 0, 'pcs'),
  ('Fleece Jacket Zip', 'FZ-BLK-019', 'Zips', 'Accessories', 'Black',  20, 0, 'pcs'),
  ('Fleece Jacket Zip', 'FZ-BGE-020', 'Zips', 'Accessories', 'Beige',  20, 0, 'pcs');

-- ── Elastic ───────────────────────────────────────────────────────────────
INSERT OR IGNORE INTO products (name, sku, category, subcategory, color, price, stock_quantity, unit) VALUES
  ('1 Inch Elastic',   'EL-1IN-021',  'Elastic', 'Accessories', 'White', 230, 0, 'roll'),
  ('1.5 Inch Elastic', 'EL-15IN-022', 'Elastic', 'Accessories', 'White', 280, 0, 'roll');

-- ── Stoppers — KSh 5/pc ──────────────────────────────────────────────────
INSERT OR IGNORE INTO products (name, sku, category, subcategory, color, price, stock_quantity, unit) VALUES
  ('Stoppers', 'CL-PLS-024', 'Accessories', 'Accessories', 'Black', 5, 0, 'pcs');

-- ── Neck Cord — KSh 8/m ──────────────────────────────────────────────────
INSERT OR IGNORE INTO products (name, sku, category, subcategory, color, price, stock_quantity, unit) VALUES
  ('Neck Cord', 'TT-FC-023', 'Cord', 'Accessories', 'Black', 8, 0, 'm');

-- ── Fleece Cord — KSh 8/m individual, whole roll 100m @ KSh 750 ──────────
INSERT OR IGNORE INTO products (name, sku, category, subcategory, color, price, stock_quantity, unit) VALUES
  ('Fleece Cord', 'EC-SHK-025', 'Cord', 'Accessories', 'Black', 8, 0, 'm');
