import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import initSqlJs from 'sql.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'database.db');
const SCHEMA_PATH = path.join(__dirname, '..', 'database', 'schema.sql');
const SEED_PATH = path.join(__dirname, '..', 'database', 'seed.sql');

let SQL = null;
let db = null;

export async function getDb() {
  if (db) return db;

  if (!SQL) {
    // In packaged Electron, sql-wasm.wasm is unpacked outside the asar archive.
    // RESOURCES_PATH is injected by electron.cjs via utilityProcess env.
    const wasmDir = process.env.RESOURCES_PATH
      ? path.join(process.env.RESOURCES_PATH, 'app.asar.unpacked', 'node_modules', 'sql.js', 'dist')
      : path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist');
    SQL = await initSqlJs({
      locateFile: (file) => path.join(wasmDir, file),
    });
  }

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run('PRAGMA foreign_keys = ON');
  return db;
}

export function saveDb() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
}

function runMigrations(database) {
  // Add customer_name to transactions if missing (safe migration)
  try {
    database.run('ALTER TABLE transactions ADD COLUMN customer_name TEXT');
    console.log('✅ Migration: added customer_name to transactions');
  } catch {
    // Column already exists — ignore
  }

  // Create customers table if missing
  try {
    database.run(`
      CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Migration: customers table ready');
  } catch (err) {
    console.error('Migration error (customers):', err.message);
  }

  // Add customer_id FK to transactions if missing
  try {
    database.run('ALTER TABLE transactions ADD COLUMN customer_id INTEGER REFERENCES customers(id)');
    console.log('✅ Migration: added customer_id to transactions');
  } catch {
    // Column already exists — ignore
  }

  // Add unit to products
  try {
    database.run("ALTER TABLE products ADD COLUMN unit TEXT DEFAULT 'pcs'");
    console.log('✅ Migration: added unit to products');
  } catch {
    // Column already exists — ignore
  }

  // Add size to products
  try {
    database.run("ALTER TABLE products ADD COLUMN size TEXT");
    console.log('✅ Migration: added size to products');
  } catch {
    // Column already exists — ignore
  }

  // Add payment_reference to transactions
  try {
    database.run('ALTER TABLE transactions ADD COLUMN payment_reference TEXT');
    console.log('✅ Migration: added payment_reference to transactions');
  } catch {
    // Column already exists — ignore
  }

  // ── NEW: is_material flag on products ──────────────────────────────────────
  try {
    database.run('ALTER TABLE products ADD COLUMN is_material INTEGER DEFAULT 0');
    console.log('✅ Migration: added is_material to products');
  } catch { /* already exists */ }

  // ── NEW: lot_id + location on transaction_items ───────────────────────────
  try {
    database.run('ALTER TABLE transaction_items ADD COLUMN lot_id INTEGER REFERENCES material_lots(id)');
    console.log('✅ Migration: added lot_id to transaction_items');
  } catch { /* already exists */ }
  try {
    database.run("ALTER TABLE transaction_items ADD COLUMN location TEXT DEFAULT 'shop'");
    console.log('✅ Migration: added location to transaction_items');
  } catch { /* already exists */ }
  try {
    database.run('ALTER TABLE transaction_items ADD COLUMN color TEXT');
    console.log('✅ Migration: added color to transaction_items');
  } catch { /* already exists */ }

  // ── NEW: material_lots table ───────────────────────────────────────────────
  try {
    database.run(`
      CREATE TABLE IF NOT EXISTS material_lots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        color TEXT NOT NULL,
        length_meters REAL NOT NULL,
        remaining_meters REAL NOT NULL,
        price_per_meter REAL NOT NULL DEFAULT 0,
        location TEXT NOT NULL DEFAULT 'shop',
        status TEXT NOT NULL DEFAULT 'active',
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);
    console.log('✅ Migration: material_lots table ready');
  } catch (err) {
    console.error('Migration error (material_lots):', err.message);
  }

  // ── NEW: piece_stock table ─────────────────────────────────────────────────
  try {
    database.run(`
      CREATE TABLE IF NOT EXISTS piece_stock (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        location TEXT NOT NULL DEFAULT 'shop',
        quantity REAL NOT NULL DEFAULT 0,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id),
        UNIQUE(product_id, location)
      )
    `);
    console.log('✅ Migration: piece_stock table ready');
  } catch (err) {
    console.error('Migration error (piece_stock):', err.message);
  }

  // ── NEW: stock_transfers table ─────────────────────────────────────────────
  try {
    database.run(`
      CREATE TABLE IF NOT EXISTS stock_transfers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        transfer_type TEXT NOT NULL,
        product_id INTEGER NOT NULL,
        material_lot_id INTEGER,
        color TEXT,
        quantity REAL NOT NULL,
        notes TEXT,
        performed_by TEXT DEFAULT 'admin',
        transferred_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id),
        FOREIGN KEY (material_lot_id) REFERENCES material_lots(id)
      )
    `);
    console.log('✅ Migration: stock_transfers table ready');
  } catch (err) {
    console.error('Migration error (stock_transfers):', err.message);
  }

  // ── NEW: color_code on material_lots ─────────────────────────────────────
  try {
    database.run('ALTER TABLE material_lots ADD COLUMN color_code TEXT');
    console.log('✅ Migration: added color_code to material_lots');
  } catch { /* already exists */ }

  // ── NEW: dual pricing on products ─────────────────────────────────────────
  try {
    database.run('ALTER TABLE products ADD COLUMN cut_price_per_meter REAL DEFAULT 460');
    console.log('✅ Migration: added cut_price_per_meter to products');
  } catch { /* already exists */ }
  try {
    database.run('ALTER TABLE products ADD COLUMN roll_price_per_meter REAL DEFAULT 440');
    console.log('✅ Migration: added roll_price_per_meter to products');
  } catch { /* already exists */ }

  // ── Rename product names: strip " - Color" suffix (color already in color col) ──
  try {
    database.run(`
      UPDATE products
      SET name = TRIM(SUBSTR(name, 1, INSTR(name, ' - ') - 1))
      WHERE INSTR(name, ' - ') > 0
        AND color IS NOT NULL
        AND color != ''
        AND (is_material IS NULL OR is_material = 0)
    `);
    console.log('✅ Migration: cleaned product names (stripped color suffix)');
  } catch (err) {
    console.error('Migration error (rename products):', err.message);
  }

  // (material product seeding moved to _migrateToVariants)

  // (piece_stock seeding removed — stock now tracked in variants.stock_quantity)

  // ── NEW: sale_mode on transaction_items ──────────────────────────────────
  try {
    database.run("ALTER TABLE transaction_items ADD COLUMN sale_mode TEXT DEFAULT 'unit'");
    console.log('✅ Migration: added sale_mode to transaction_items');
  } catch { /* already exists */ }

  // ── NEW: kg_weight on material_lots (for future kg→meters conversion) ────
  try {
    database.run('ALTER TABLE material_lots ADD COLUMN kg_weight REAL');
    console.log('✅ Migration: added kg_weight to material_lots');
  } catch { /* already exists */ }

  // ── NEW: color_code on variants ───────────────────────────────────────────
  try {
    database.run('ALTER TABLE variants ADD COLUMN color_code TEXT');
    console.log('✅ Migration: added color_code to variants');
  } catch { /* already exists */ }

  // (warehouse piece_stock seed removed — no longer used)

  // Seed default admin user if no users exist
  const userCount = database.exec('SELECT COUNT(*) as c FROM users');
  const count = userCount[0]?.values[0]?.[0] || 0;
  if (count === 0) {
    // SHA-256 of "admin" — change via Settings after first login
    const adminHash = '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918';
    database.run(
      `INSERT OR IGNORE INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)`,
      ['admin', adminHash, 'Administrator', 'admin']
    );
    console.log('✅ Default admin user created (username: admin, password: admin)');
  }

  // ── app_config table ──────────────────────────────────────────────────────
  try {
    database.run(`
      CREATE TABLE IF NOT EXISTS app_config (
        key   TEXT PRIMARY KEY,
        value TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
  } catch { /* already exists */ }

  // ── variants table ────────────────────────────────────────────────────────
  try {
    database.run(`
      CREATE TABLE IF NOT EXISTS variants (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id     INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        color          TEXT NOT NULL DEFAULT '',
        size           TEXT NOT NULL DEFAULT '',
        price          REAL NOT NULL DEFAULT 0,
        stock_quantity REAL NOT NULL DEFAULT 0,
        unit           TEXT DEFAULT 'pcs',
        created_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(product_id, color, size)
      )
    `);
    console.log('✅ Migration: variants table ready');
  } catch (err) { console.error('variants table error:', err.message); }

  // ── product_name + variant_id + size on transaction_items ─────────────────
  try { database.run('ALTER TABLE transaction_items ADD COLUMN product_name TEXT'); } catch { /* exists */ }
  try { database.run('ALTER TABLE transaction_items ADD COLUMN variant_id INTEGER REFERENCES variants(id)'); } catch { /* exists */ }
  try { database.run('ALTER TABLE transaction_items ADD COLUMN size TEXT'); } catch { /* exists */ }

  // ── Bulk + discount pricing columns on products ───────────────────────────
  try {
    database.run('ALTER TABLE products ADD COLUMN bulk_price REAL');
    console.log('✅ Migration: added bulk_price to products');
  } catch { /* already exists */ }
  try {
    database.run('ALTER TABLE products ADD COLUMN bulk_qty REAL');
    console.log('✅ Migration: added bulk_qty to products');
  } catch { /* already exists */ }
  try {
    database.run('ALTER TABLE products ADD COLUMN bulk_label TEXT');
    console.log('✅ Migration: added bulk_label to products');
  } catch { /* already exists */ }
  // discount_threshold / discount_price: auto-apply discount when qty ≥ threshold
  try {
    database.run('ALTER TABLE products ADD COLUMN discount_threshold REAL');
    console.log('✅ Migration: added discount_threshold to products');
  } catch { /* already exists */ }
  try {
    database.run('ALTER TABLE products ADD COLUMN discount_price REAL');
    console.log('✅ Migration: added discount_price to products');
  } catch { /* already exists */ }

  // (Eagle Style product normalisation removed — replaced by _migrateToVariants)

}

// ─────────────────────────────────────────────────────────────────────────────
// Real inventory seed — runs once on first startup after migration
// ─────────────────────────────────────────────────────────────────────────────
function _seedRealInventory(db) {
  // Helper: get product ID by SKU
  const pid = (sku) => {
    const r = db.exec(`SELECT id FROM products WHERE sku='${sku}' LIMIT 1`);
    return r[0]?.values[0]?.[0] || null;
  };

  const K = 1.62; // kg → meters for Fleece

  // ── Fleece Material — Shop lots (actual weights supplied) ─────────────────
  const fleeceId = pid('MAT-FLEECE');
  if (fleeceId) {
    const shopLots = [
      { color: 'Royal Blue',  kg: 24.6 },
      { color: 'Red',         kg: 24   },
      { color: 'Red',         kg: 24   },
      { color: 'Red',         kg: 23   },
      { color: 'Brown',       kg: 25.1 },
      { color: 'Sky Blue',    kg: 22.1 },
      { color: 'Sky Blue',    kg: 24.1 },
      { color: 'Purple',      kg: 24.5 },
      { color: 'Green',       kg: 23.8 },
      { color: 'Green',       kg: 24.3 },
      { color: 'Wine Red',    kg: 23.5 },
      { color: 'Navy',        kg: 26.3 },
      { color: 'Black',       kg: 24.3 },
      { color: 'Maroon',      kg: 24.2 },
      { color: 'Beige',       kg: 24   },
    ];
    for (const lot of shopLots) {
      const m = Math.round(lot.kg * K * 10) / 10;
      db.run(
        `INSERT INTO material_lots (product_id, color, length_meters, remaining_meters, price_per_meter, location, status, kg_weight)
         VALUES (?, ?, ?, ?, ?, 'shop', 'active', ?)`,
        [fleeceId, lot.color, m, m, 460, lot.kg]
      );
    }
    console.log('✅ Seeded 15 Fleece shop lots');

    // ── Fleece Material — Warehouse lots (260 rolls, avg ~24 kg = 38.9m) ──────
    const warehouseLots = [
      { color: 'Maroon',       count: 30 },
      { color: 'Green',        count: 30 },
      { color: 'Wine Red',     count: 13 },
      { color: 'Red',          count: 25 },
      { color: 'Black',        count: 13 },
      { color: 'Brown',        count: 13 },
      { color: 'Dark Purple',  count: 13 },
      { color: 'Royal Blue',   count: 15 },
      { color: 'Navy Blue',    count: 35 },
      { color: 'Sky Blue',     count: 13 },
      { color: 'Grey',         count: 20 },
      { color: 'Beige',        count: 14 },
      { color: 'Light Purple', count: 13 },
      { color: 'Ocean Blue',   count: 13 },
    ];
    const AVG_M = Math.round(24 * K * 10) / 10; // 38.9
    for (const entry of warehouseLots) {
      for (let i = 0; i < entry.count; i++) {
        db.run(
          `INSERT INTO material_lots (product_id, color, length_meters, remaining_meters, price_per_meter, location, status, notes)
           VALUES (?, ?, ?, ?, ?, 'warehouse', 'active', '~24 kg (estimated)')`,
          [fleeceId, entry.color, AVG_M, AVG_M, 460]
        );
      }
    }
    console.log('✅ Seeded 260 Fleece warehouse lots');
  }

  // ── Special Derrick — Shop lots ───────────────────────────────────────────
  // T2 (11m) + T3 (1.25m) = 12.25m deducted from Red (FIFO → first Red lot)
  const sdrkId = pid('MAT-SDRK');
  if (sdrkId) {
    const sdrkLots = [
      // Red — first lot reduced by 12.25m sold yesterday
      { color: 'Red',        m: 63 - 12.25 },
      { color: 'Red',        m: 65          },
      { color: 'Red',        m: 62          },
      { color: 'Maroon',     m: 67          },
      { color: 'Maroon',     m: 63          },
      { color: 'Maroon',     m: 64          },
      { color: 'Maroon',     m: 62          },
      { color: 'Royal Blue', m: 64          },
      { color: 'Royal Blue', m: 64          },
      { color: 'Royal Blue', m: 74          },
      { color: 'Royal Blue', m: 74          },
      { color: 'Royal Blue', m: 69          },
      { color: 'Sky Blue',   m: 62          },
      { color: 'Sky Blue',   m: 62          },
      { color: 'Sky Blue',   m: 61          },
      { color: 'Sky Blue',   m: 65          },
      { color: 'Green',      m: 63          },
      { color: 'Green',      m: 63          },
      { color: 'Green',      m: 63          },
      { color: 'Green',      m: 61          },
      { color: 'Green',      m: 61          },
      { color: 'Navy',       m: 63          },
      { color: 'Navy',       m: 54          },
      { color: 'Navy',       m: 62          },
      { color: 'Navy',       m: 62          },
      { color: 'Navy',       m: 61          },
      { color: 'Navy',       m: 63          },
      { color: 'Navy',       m: 63          },
      { color: 'Navy',       m: 61          },
    ];
    for (const lot of sdrkLots) {
      const orig = lot.color === 'Red' && lot.m < 63 ? 63 : lot.m;
      db.run(
        `INSERT INTO material_lots (product_id, color, length_meters, remaining_meters, price_per_meter, location, status)
         VALUES (?, ?, ?, ?, ?, 'shop', ?)`,
        [sdrkId, lot.color, orig, lot.m, 220, lot.m > 0 ? 'active' : 'depleted']
      );
    }
    console.log('✅ Seeded 29 Special Derrick shop lots');
  }

  // ── Normal Derrick Navy — Shop lots ──────────────────────────────────────
  const ndrkId = pid('MAT-NDRK');
  if (ndrkId) {
    for (const m of [70, 69, 71, 73, 59]) {
      db.run(
        `INSERT INTO material_lots (product_id, color, length_meters, remaining_meters, price_per_meter, location, status)
         VALUES (?, 'Navy', ?, ?, ?, 'shop', 'active')`,
        [ndrkId, m, m, 240]
      );
    }
    console.log('✅ Seeded 5 Normal Derrick shop lots');
  }

  // ── Piece stock (shop) — current quantities (post-sales) ─────────────────
  const shopStocks = [
    // Sewing Thread (post-sales: Black -3, Navy-599 -2, Royal Blue-549 -1)
    ['ST-WHT-001',    25],
    ['ST-RBL549-002', 14],  // started ~15, sold 1 today
    ['ST-RED112-003', 20],
    ['ST-BLK-005',    22],  // started ~25, sold 3 yesterday
    ['ST-DNV599-006', 28],  // started ~30, sold 2 yesterday
    ['ST-GRN220-007', 18],
    // Embroidery Thread
    ['ET-BLK-008',    10],
    ['ET-RED563-009', 10],
    ['ET-RBL693-010', 10],
    ['ET-YLW521-011', 10],
    ['ET-WHTB242-012',10],
    // Zips
    ['FZ-MRN-018', 50],
    ['FZ-BLK-019', 50],
    ['FZ-BGE-020', 50],
    // Elastic
    ['EL-1IN-021',  20],
    ['EL-15IN-022', 15],
    // Stoppers
    ['CL-PLS-024', 150],
    // Cord (in meters; Fleece Cord had 100m sold as roll)
    ['TT-FC-023',  300],  // Neck Cord
    ['EC-SHK-025', 200],  // Fleece Cord (post 100m roll sale)
  ];
  for (const [sku, qty] of shopStocks) {
    const productId = pid(sku);
    if (!productId) continue;
    db.run(
      `INSERT OR REPLACE INTO piece_stock (product_id, location, quantity, updated_at)
       VALUES (?, 'shop', ?, CURRENT_TIMESTAMP)`,
      [productId, qty]
    );
    db.run(`UPDATE products SET stock_quantity=? WHERE id=?`, [qty, productId]);
  }
  console.log('✅ Piece stock (shop) seeded');

  // ── Historical transactions ───────────────────────────────────────────────
  const insertTxn = (number, date, subtotal, total, method, itemRows) => {
    db.run(
      `INSERT OR IGNORE INTO transactions
         (transaction_number, transaction_date, subtotal, tax_amount, total, payment_method, status)
       VALUES (?, ?, ?, 0, ?, ?, 'completed')`,
      [number, date, subtotal, total, method]
    );
    const txnRes = db.exec(`SELECT id FROM transactions WHERE transaction_number='${number}' LIMIT 1`);
    const txnId = txnRes[0]?.values[0]?.[0];
    if (!txnId) return;
    for (const row of itemRows) {
      const productId = pid(row.sku);
      if (!productId) continue;
      const lineTotal = row.qty * row.price;
      db.run(
        `INSERT OR IGNORE INTO transaction_items
           (transaction_id, product_id, quantity, unit_price, line_total, color, location, sale_mode)
         VALUES (?, ?, ?, ?, ?, ?, 'shop', ?)`,
        [txnId, productId, row.qty, row.price, lineTotal, row.color || null, row.mode || 'unit']
      );
    }
  };

  // T1 — Yesterday: Sewing Thread 1 Black + 2 Navy
  insertTxn('TXN-20260415-0001', '2026-04-15 09:00:00', 195, 195, 'Cash', [
    { sku: 'ST-BLK-005',    qty: 1, price: 65  },
    { sku: 'ST-DNV599-006', qty: 2, price: 65  },
  ]);

  // T2 — Yesterday: 11m Special Derrick Red
  insertTxn('TXN-20260415-0002', '2026-04-15 10:30:00', 2420, 2420, 'Cash', [
    { sku: 'MAT-SDRK', qty: 11, price: 220, color: 'Red', mode: 'meters' },
  ]);

  // T3 — Yesterday: 1.25m Special Derrick Red
  insertTxn('TXN-20260415-0003', '2026-04-15 11:15:00', 275, 275, 'Cash', [
    { sku: 'MAT-SDRK', qty: 1.25, price: 220, color: 'Red', mode: 'meters' },
  ]);

  // T4 — Yesterday: 1 Black Sewing Thread
  insertTxn('TXN-20260415-0004', '2026-04-15 13:00:00', 65, 65, 'Cash', [
    { sku: 'ST-BLK-005', qty: 1, price: 65 },
  ]);

  // T5 — Yesterday: Fleece Cord 100m (whole roll)
  insertTxn('TXN-20260415-0005', '2026-04-15 14:30:00', 750, 750, 'Cash', [
    { sku: 'EC-SHK-025', qty: 1, price: 750, mode: 'bulk' },
  ]);

  // T6 — Yesterday: 1 Black Sewing Thread
  insertTxn('TXN-20260415-0006', '2026-04-15 16:00:00', 65, 65, 'Cash', [
    { sku: 'ST-BLK-005', qty: 1, price: 65 },
  ]);

  // T7 — Today: 1 Royal Blue Sewing Thread
  insertTxn('TXN-20260416-0001', '2026-04-16 09:30:00', 65, 65, 'Cash', [
    { sku: 'ST-RBL549-002', qty: 1, price: 65 },
  ]);

  // T8 — Today: 1.5m Navy Special Derrick
  insertTxn('TXN-20260416-0002', '2026-04-16 11:00:00', 330, 330, 'Cash', [
    { sku: 'MAT-SDRK', qty: 1.5, price: 220, color: 'Navy', mode: 'meters' },
  ]);

  console.log('✅ 8 historical transactions seeded');
} // end _seedRealInventory

// ─────────────────────────────────────────────────────────────────────────────
// One-time migration: wipe old per-color products, re-seed as item groups + variants
// Transaction history is preserved via product_name column backfill.
// ─────────────────────────────────────────────────────────────────────────────
function _migrateToVariants(database) {
  // 1. Backfill product_name into transaction_items before wiping products
  database.run(`
    UPDATE transaction_items
    SET product_name = (SELECT name FROM products WHERE id = transaction_items.product_id)
    WHERE product_name IS NULL OR product_name = ''
  `);
  console.log('✅ Backfilled product_name in transaction_items');

  // 2. Wipe old inventory
  database.run('DELETE FROM stock_movements');
  database.run('DELETE FROM piece_stock');
  database.run('DELETE FROM material_lots');
  database.run('DELETE FROM variants');
  database.run('DELETE FROM products');
  console.log('✅ Wiped old inventory');

  // 3. Seed product groups (item names only)
  const PRODUCT_GROUPS = [
    ['Sewing Thread',            'pcs', 0],
    ['Embroidery Thread',        'pcs', 0],
    ['Fleece Jacket Zip',        'pcs', 0],
    ['1 Inch Elastic',           'roll', 0],
    ['1.5 Inch Elastic',         'roll', 0],
    ['Neck Cord',                'm',   0],
    ['Fleece Cord',              'm',   0],
    ['Stoppers',                 'pcs', 0],
    ['Special Derrick Material', 'm',   1],
    ['Normal Derrick',           'm',   1],
  ];
  for (const [name, unit, is_material] of PRODUCT_GROUPS) {
    database.run(
      'INSERT INTO products (name, unit, is_material, price, stock_quantity) VALUES (?, ?, ?, 0, 0)',
      [name, unit, is_material]
    );
  }
  console.log('✅ Product groups seeded');

  // Helper: get product id by name
  const pid = (name) => {
    const r = database.exec(`SELECT id FROM products WHERE name='${name.replace(/'/g, "''")}'`);
    return r[0]?.values[0]?.[0] || null;
  };

  // Helper: insert variant
  const addV = (productName, color, size, price, stock, unit) => {
    const productId = pid(productName);
    if (!productId) { console.warn(`Product not found: ${productName}`); return; }
    const prod = database.exec(`SELECT unit FROM products WHERE id=${productId}`);
    const pUnit = unit || prod[0]?.values[0]?.[0] || 'pcs';
    database.run(
      `INSERT OR IGNORE INTO variants (product_id, color, size, price, stock_quantity, unit)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [productId, color, size, price, stock, pUnit]
    );
  };

  // 4. Seed variants

  // Sewing Thread — 6 colors, Ksh 65 each
  for (const [color, stock] of [
    ['White', 25], ['Royal Blue-549', 14], ['Red-112', 20],
    ['Black', 22], ['Navy-599', 28], ['Green-220', 18],
  ]) addV('Sewing Thread', color, '', 65, stock);

  // Embroidery Thread — 5 colors, Ksh 290 each
  for (const color of ['Black', 'Red-563', 'Royal Blue-693', 'Yellow-521', 'White-B242']) {
    addV('Embroidery Thread', color, '', 290, 10);
  }

  // Fleece Jacket Zip — 3 colors × 5 sizes, Ksh 20 each, 50 stock each
  for (const color of ['Maroon', 'Black', 'Beige']) {
    for (const size of ['24', '26', '28', '30', '32']) {
      addV('Fleece Jacket Zip', color, size, 20, 50);
    }
  }

  // Elastics
  addV('1 Inch Elastic',   'White', '', 230, 20);
  addV('1.5 Inch Elastic', 'White', '', 280, 15);

  // Cord (no color/size)
  addV('Neck Cord',   '', '', 8, 300);
  addV('Fleece Cord', '', '', 8, 200);

  // Stoppers
  addV('Stoppers', 'Black', '', 5, 150);

  // Material variants (stock tracked via material_lots, variant defines available colors + price)
  for (const color of ['Red', 'Maroon', 'Royal Blue', 'Sky Blue', 'Green', 'Navy']) {
    addV('Special Derrick Material', color, '', 220, 0, 'm');
  }
  addV('Normal Derrick', 'Navy', '', 240, 0, 'm');

  console.log('✅ Variants seeded');

  // 5. Seed material lots for Derrick materials
  const sdrkId = pid('Special Derrick Material');
  if (sdrkId) {
    const lots = [
      { color: 'Red',        orig: 63, rem: 63 - 12.25 }, // 12.25m sold (T2+T3)
      { color: 'Red',        orig: 65, rem: 65 },
      { color: 'Red',        orig: 62, rem: 62 },
      { color: 'Maroon',     orig: 67, rem: 67 },
      { color: 'Maroon',     orig: 63, rem: 63 },
      { color: 'Maroon',     orig: 64, rem: 64 },
      { color: 'Maroon',     orig: 62, rem: 62 },
      { color: 'Royal Blue', orig: 64, rem: 64 },
      { color: 'Royal Blue', orig: 64, rem: 64 },
      { color: 'Royal Blue', orig: 74, rem: 74 },
      { color: 'Royal Blue', orig: 74, rem: 74 },
      { color: 'Royal Blue', orig: 69, rem: 69 },
      { color: 'Sky Blue',   orig: 62, rem: 62 },
      { color: 'Sky Blue',   orig: 62, rem: 62 },
      { color: 'Sky Blue',   orig: 61, rem: 61 },
      { color: 'Sky Blue',   orig: 65, rem: 65 },
      { color: 'Green',      orig: 63, rem: 63 },
      { color: 'Green',      orig: 63, rem: 63 },
      { color: 'Green',      orig: 63, rem: 63 },
      { color: 'Green',      orig: 61, rem: 61 },
      { color: 'Green',      orig: 61, rem: 61 },
      { color: 'Navy',       orig: 63, rem: 63 - 1.5 }, // 1.5m sold (T8)
      { color: 'Navy',       orig: 54, rem: 54 },
      { color: 'Navy',       orig: 62, rem: 62 },
      { color: 'Navy',       orig: 62, rem: 62 },
      { color: 'Navy',       orig: 61, rem: 61 },
      { color: 'Navy',       orig: 63, rem: 63 },
      { color: 'Navy',       orig: 63, rem: 63 },
      { color: 'Navy',       orig: 61, rem: 61 },
    ];
    for (const { color, orig, rem } of lots) {
      database.run(
        `INSERT INTO material_lots (product_id, color, length_meters, remaining_meters, price_per_meter, location, status)
         VALUES (?, ?, ?, ?, 220, 'shop', ?)`,
        [sdrkId, color, orig, rem, rem > 0 ? 'active' : 'depleted']
      );
    }
    console.log('✅ Special Derrick lots seeded');
  }

  const ndrkId = pid('Normal Derrick');
  if (ndrkId) {
    for (const m of [70, 69, 71, 73, 59]) {
      database.run(
        `INSERT INTO material_lots (product_id, color, length_meters, remaining_meters, price_per_meter, location, status)
         VALUES (?, 'Navy', ?, ?, 240, 'shop', 'active')`,
        [ndrkId, m, m]
      );
    }
    console.log('✅ Normal Derrick lots seeded');
  }

  console.log('✅ _migrateToVariants complete');
}

// ─────────────────────────────────────────────────────────────────────────────
// v2 patch: add White Fleece Jacket Zip variants + historical transactions
// ─────────────────────────────────────────────────────────────────────────────
function _migrateVariantsV2(database) {
  const pid = (name) => {
    const r = database.exec(`SELECT id FROM products WHERE name='${name.replace(/'/g, "''")}'`);
    return r[0]?.values[0]?.[0] || null;
  };
  const vid = (productName, color, size) => {
    const productId = pid(productName);
    if (!productId) return null;
    const r = database.exec(
      `SELECT id FROM variants WHERE product_id=${productId} AND color='${color.replace(/'/g,"''")}' AND size='${size.replace(/'/g,"''")}' LIMIT 1`
    );
    return r[0]?.values[0]?.[0] || null;
  };

  // 1. Add White Fleece Jacket Zip for all 5 sizes (size 32 = 49 stock, rest = 50)
  const fjzId = pid('Fleece Jacket Zip');
  if (fjzId) {
    for (const size of ['24', '26', '28', '30', '32']) {
      const stock = size === '32' ? 49 : 50;
      database.run(
        `INSERT OR IGNORE INTO variants (product_id, color, size, price, stock_quantity, unit)
         VALUES (?, 'White', ?, 20, ?, 'pcs')`,
        [fjzId, size, stock]
      );
    }
    console.log('✅ v2: White Fleece Jacket Zip variants added');
  }

  // 2. 1.5 Inch Elastic White: stock was 15, sold 1 → now 14
  const elasticId = pid('1.5 Inch Elastic');
  if (elasticId) {
    database.run(
      `UPDATE variants SET stock_quantity = 14 WHERE product_id = ? AND color = 'White' AND size = ''`,
      [elasticId]
    );
    console.log('✅ v2: 1.5 Inch Elastic stock adjusted to 14');
  }

  // 3. Seed historical transactions (stock already pre-adjusted in variant seed)
  const insertTxnSeed = (number, date, items, method) => {
    let subtotal = 0;
    for (const item of items) subtotal += item.price * item.qty;

    database.run(
      `INSERT OR IGNORE INTO transactions
         (transaction_number, transaction_date, subtotal, tax_amount, total, payment_method, status)
       VALUES (?, ?, ?, 0, ?, ?, 'completed')`,
      [number, date, subtotal, subtotal, method]
    );
    const txnRes = database.exec(
      `SELECT id FROM transactions WHERE transaction_number='${number}' LIMIT 1`
    );
    const txnId = txnRes[0]?.values[0]?.[0];
    if (!txnId) return;

    for (const item of items) {
      const productId = pid(item.productName);
      if (!productId) { console.warn(`Seed txn: product not found: ${item.productName}`); continue; }
      const variantId = (!item.isMaterial && (item.color !== undefined || item.size !== undefined))
        ? vid(item.productName, item.color || '', item.size || '')
        : null;
      const lineTotal = item.price * item.qty;
      database.run(
        `INSERT OR IGNORE INTO transaction_items
           (transaction_id, product_id, variant_id, product_name, quantity, unit_price, line_total, color, size, location, sale_mode)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'shop', ?)`,
        [txnId, productId, variantId, item.productName, item.qty, item.price, lineTotal,
         item.color || null, item.size || null, item.saleMode || 'unit']
      );
    }
  };

  // Apr 15 transactions
  insertTxnSeed('TXN-20260415-0001', '2026-04-15 09:00:00', [
    { productName: 'Sewing Thread', color: 'Black',    size: '', price: 65, qty: 1 },
    { productName: 'Sewing Thread', color: 'Navy-599', size: '', price: 65, qty: 2 },
  ], 'Cash');
  insertTxnSeed('TXN-20260415-0002', '2026-04-15 10:30:00', [
    { productName: 'Special Derrick Material', color: 'Red', price: 220, qty: 11,   saleMode: 'meters', isMaterial: true },
  ], 'Cash');
  insertTxnSeed('TXN-20260415-0003', '2026-04-15 11:15:00', [
    { productName: 'Special Derrick Material', color: 'Red', price: 220, qty: 1.25, saleMode: 'meters', isMaterial: true },
  ], 'Cash');
  insertTxnSeed('TXN-20260415-0004', '2026-04-15 13:00:00', [
    { productName: 'Sewing Thread', color: 'Black', size: '', price: 65, qty: 1 },
  ], 'Cash');
  insertTxnSeed('TXN-20260415-0005', '2026-04-15 14:30:00', [
    { productName: 'Fleece Cord', color: '', size: '', price: 750, qty: 1, saleMode: 'bulk' },
  ], 'Cash');
  insertTxnSeed('TXN-20260415-0006', '2026-04-15 16:00:00', [
    { productName: 'Sewing Thread', color: 'Black', size: '', price: 65, qty: 1 },
  ], 'Cash');

  // Apr 16 transactions
  insertTxnSeed('TXN-20260416-0001', '2026-04-16 09:30:00', [
    { productName: 'Sewing Thread', color: 'Royal Blue-549', size: '', price: 65, qty: 1 },
  ], 'Cash');
  insertTxnSeed('TXN-20260416-0002', '2026-04-16 11:00:00', [
    { productName: 'Special Derrick Material', color: 'Navy', price: 220, qty: 1.5, saleMode: 'meters', isMaterial: true },
  ], 'Cash');
  insertTxnSeed('TXN-20260416-0003', '2026-04-16 12:00:00', [
    { productName: 'Fleece Jacket Zip', color: 'White', size: '32', price: 20, qty: 1 },
  ], 'Cash');
  insertTxnSeed('TXN-20260416-0004', '2026-04-16 13:00:00', [
    { productName: '1.5 Inch Elastic', color: 'White', size: '', price: 280, qty: 1 },
  ], 'Cash');

  console.log('✅ v2: 10 historical transactions seeded');
}

// ─────────────────────────────────────────────────────────────────────────────
// v3 patch: add Fleece Material product + all material lots (Fleece, Derrick)
// ─────────────────────────────────────────────────────────────────────────────
function _migrateVariantsV3(database) {
  const pid = (name) => {
    const r = database.exec(`SELECT id FROM products WHERE name='${name.replace(/'/g, "''")}'`);
    return r[0]?.values[0]?.[0] || null;
  };

  // 1. Add Fleece Material product group if not exists
  const existingFleece = pid('Fleece Material');
  if (!existingFleece) {
    database.run(
      'INSERT INTO products (name, unit, is_material, price, stock_quantity) VALUES (?, ?, 1, 0, 0)',
      ['Fleece Material', 'm']
    );
    console.log('✅ v3: Fleece Material product added');
  }

  // 2. Seed Fleece Material variants (11 shop colors)
  const fleeceId = pid('Fleece Material');
  if (fleeceId) {
    const fleeceColors = [
      'Royal Blue', 'Red', 'Brown', 'Sky Blue', 'Purple',
      'Green', 'Wine Red', 'Navy', 'Black', 'Maroon', 'Beige',
    ];
    for (const color of fleeceColors) {
      database.run(
        `INSERT OR IGNORE INTO variants (product_id, color, size, price, stock_quantity, unit)
         VALUES (?, ?, '', 460, 0, 'm')`,
        [fleeceId, color]
      );
    }
    console.log('✅ v3: Fleece Material variants seeded');
  }

  // 3. Wipe all material lots and reseed
  database.run('DELETE FROM material_lots');
  console.log('✅ v3: material_lots wiped');

  const K = 1.62; // kg → meters for Fleece

  // ── Fleece Material — Shop lots ───────────────────────────────────────────
  const fleeceIdFresh = pid('Fleece Material');
  if (fleeceIdFresh) {
    const shopLots = [
      { color: 'Royal Blue', kg: 24.6 },
      { color: 'Red',        kg: 24   },
      { color: 'Red',        kg: 24   },
      { color: 'Red',        kg: 23   },
      { color: 'Brown',      kg: 25.1 },
      { color: 'Sky Blue',   kg: 22.1 },
      { color: 'Sky Blue',   kg: 24.1 },
      { color: 'Purple',     kg: 24.5 },
      { color: 'Green',      kg: 23.8 },
      { color: 'Green',      kg: 24.3 },
      { color: 'Wine Red',   kg: 23.5 },
      { color: 'Navy',       kg: 26.3 },
      { color: 'Black',      kg: 24.3 },
      { color: 'Maroon',     kg: 24.2 },
      { color: 'Beige',      kg: 24   },
    ];
    for (const lot of shopLots) {
      const m = Math.round(lot.kg * K * 10) / 10;
      database.run(
        `INSERT INTO material_lots (product_id, color, length_meters, remaining_meters, price_per_meter, location, status, kg_weight)
         VALUES (?, ?, ?, ?, 460, 'shop', 'active', ?)`,
        [fleeceIdFresh, lot.color, m, m, lot.kg]
      );
    }
    console.log('✅ v3: 15 Fleece shop lots seeded');
  }

  // ── Special Derrick Material — Shop lots ──────────────────────────────────
  const sdrkId = pid('Special Derrick Material');
  if (sdrkId) {
    const lots = [
      // Red: first lot has 12.25m sold (T2 11m + T3 1.25m)
      { color: 'Red',        orig: 63, rem: 63 - 12.25 },
      { color: 'Red',        orig: 65, rem: 65 },
      { color: 'Red',        orig: 62, rem: 62 },
      { color: 'Maroon',     orig: 67, rem: 67 },
      { color: 'Maroon',     orig: 63, rem: 63 },
      { color: 'Maroon',     orig: 64, rem: 64 },
      { color: 'Maroon',     orig: 62, rem: 62 },
      { color: 'Royal Blue', orig: 64, rem: 64 },
      { color: 'Royal Blue', orig: 64, rem: 64 },
      { color: 'Royal Blue', orig: 74, rem: 74 },
      { color: 'Royal Blue', orig: 74, rem: 74 },
      { color: 'Royal Blue', orig: 69, rem: 69 },
      { color: 'Sky Blue',   orig: 62, rem: 62 },
      { color: 'Sky Blue',   orig: 62, rem: 62 },
      { color: 'Sky Blue',   orig: 61, rem: 61 },
      { color: 'Sky Blue',   orig: 65, rem: 65 },
      { color: 'Green',      orig: 63, rem: 63 },
      { color: 'Green',      orig: 63, rem: 63 },
      { color: 'Green',      orig: 63, rem: 63 },
      { color: 'Green',      orig: 61, rem: 61 },
      { color: 'Green',      orig: 61, rem: 61 },
      // Navy: first lot has 1.5m sold (T8)
      { color: 'Navy',       orig: 63, rem: 63 - 1.5 },
      { color: 'Navy',       orig: 54, rem: 54 },
      { color: 'Navy',       orig: 62, rem: 62 },
      { color: 'Navy',       orig: 62, rem: 62 },
      { color: 'Navy',       orig: 61, rem: 61 },
      { color: 'Navy',       orig: 63, rem: 63 },
      { color: 'Navy',       orig: 63, rem: 63 },
      { color: 'Navy',       orig: 61, rem: 61 },
    ];
    for (const { color, orig, rem } of lots) {
      database.run(
        `INSERT INTO material_lots (product_id, color, length_meters, remaining_meters, price_per_meter, location, status)
         VALUES (?, ?, ?, ?, 220, 'shop', ?)`,
        [sdrkId, color, orig, rem, rem > 0 ? 'active' : 'depleted']
      );
    }
    console.log('✅ v3: 29 Special Derrick lots seeded');
  }

  // ── Normal Derrick — Shop lots ────────────────────────────────────────────
  const ndrkId = pid('Normal Derrick');
  if (ndrkId) {
    for (const m of [70, 69, 71, 73, 59]) {
      database.run(
        `INSERT INTO material_lots (product_id, color, length_meters, remaining_meters, price_per_meter, location, status)
         VALUES (?, 'Navy', ?, ?, 240, 'shop', 'active')`,
        [ndrkId, m, m]
      );
    }
    console.log('✅ v3: 5 Normal Derrick lots seeded');
  }

  console.log('✅ _migrateVariantsV3 complete');
}

export async function initializeDatabase() {
  const database = await getDb();

  // Run schema
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
  database.run(schema);
  console.log('✅ Database schema created successfully');

  // Run migrations
  runMigrations(database);

  // ── Variants migration — wipe old products, reseed as item groups + variants ──
  const variantsCheck = database.exec(`SELECT value FROM app_config WHERE key='schema_variants_v1'`);
  const variantsDone = variantsCheck[0]?.values[0]?.[0] === '1';
  if (!variantsDone) {
    // Only run seed.sql on first boot (before variants system)
    const seed = fs.readFileSync(SEED_PATH, 'utf8');
    database.run(seed);
    console.log('✅ Seed data loaded');

    try {
      _migrateToVariants(database);
      database.run(`INSERT OR REPLACE INTO app_config (key, value) VALUES ('schema_variants_v1', '1')`);
      database.run(`INSERT OR REPLACE INTO app_config (key, value) VALUES ('real_inventory_v1', '1')`);
      console.log('✅ Schema variants migration complete');
    } catch (err) {
      console.error('❌ Variants migration error:', err.message);
    }
  }

  // ── Cleanup: remove old per-color products with SKUs (added by seed.sql re-runs) ──
  const cleanupCheck = database.exec(`SELECT value FROM app_config WHERE key='seed_cleanup_v1'`);
  const cleanupDone = cleanupCheck[0]?.values[0]?.[0] === '1';
  if (!cleanupDone) {
    try {
      database.run(`DELETE FROM products WHERE sku IS NOT NULL AND sku != ''`);
      database.run(`INSERT OR REPLACE INTO app_config (key, value) VALUES ('seed_cleanup_v1', '1')`);
      console.log('✅ Cleaned up old SKU-based products');
    } catch (err) {
      console.error('❌ Seed cleanup error:', err.message);
    }
  }

  // ── v2: White Fleece Jacket Zip variants + historical transactions ─────────
  const v2Check = database.exec(`SELECT value FROM app_config WHERE key='schema_variants_v2'`);
  const v2Done = v2Check[0]?.values[0]?.[0] === '1';
  if (!v2Done) {
    try {
      _migrateVariantsV2(database);
      database.run(`INSERT OR REPLACE INTO app_config (key, value) VALUES ('schema_variants_v2', '1')`);
      console.log('✅ v2 migration complete');
    } catch (err) {
      console.error('❌ v2 migration error:', err.message);
    }
  }

  // ── v3: Fleece Material product + all material lots reseeded ──────────────
  const v3Check = database.exec(`SELECT value FROM app_config WHERE key='schema_variants_v3'`);
  const v3Done = v3Check[0]?.values[0]?.[0] === '1';
  if (!v3Done) {
    try {
      _migrateVariantsV3(database);
      database.run(`INSERT OR REPLACE INTO app_config (key, value) VALUES ('schema_variants_v3', '1')`);
      console.log('✅ v3 migration complete');
    } catch (err) {
      console.error('❌ v3 migration error:', err.message);
    }
  }

  // Save to disk
  saveDb();

  const result = database.exec('SELECT COUNT(*) as count FROM products');
  const count = result[0]?.values[0]?.[0] || 0;
  console.log(`📦 Products in database: ${count}`);
  console.log('✅ Database initialization complete');
}

// Run migrations on every server start (idempotent)
export async function runStartupMigrations() {
  const database = await getDb();
  runMigrations(database);

  // Cleanup old SKU-based products if not done yet
  const cleanupCheck = database.exec(`SELECT value FROM app_config WHERE key='seed_cleanup_v1'`);
  const cleanupDone = cleanupCheck[0]?.values[0]?.[0] === '1';
  if (!cleanupDone) {
    try {
      database.run(`DELETE FROM products WHERE sku IS NOT NULL AND sku != ''`);
      database.run(`INSERT OR REPLACE INTO app_config (key, value) VALUES ('seed_cleanup_v1', '1')`);
      console.log('✅ Cleaned up old SKU-based products');
    } catch (err) {
      console.error('❌ Seed cleanup error:', err.message);
    }
  }

  // v2: White Fleece Jacket Zip variants + historical transactions
  const v2Check = database.exec(`SELECT value FROM app_config WHERE key='schema_variants_v2'`);
  const v2Done = v2Check[0]?.values[0]?.[0] === '1';
  if (!v2Done) {
    try {
      _migrateVariantsV2(database);
      database.run(`INSERT OR REPLACE INTO app_config (key, value) VALUES ('schema_variants_v2', '1')`);
      console.log('✅ v2 migration complete');
    } catch (err) {
      console.error('❌ v2 migration error:', err.message);
    }
  }

  // v3: Fleece Material product + all material lots reseeded
  const v3Check = database.exec(`SELECT value FROM app_config WHERE key='schema_variants_v3'`);
  const v3Done = v3Check[0]?.values[0]?.[0] === '1';
  if (!v3Done) {
    try {
      _migrateVariantsV3(database);
      database.run(`INSERT OR REPLACE INTO app_config (key, value) VALUES ('schema_variants_v3', '1')`);
      console.log('✅ v3 migration complete');
    } catch (err) {
      console.error('❌ v3 migration error:', err.message);
    }
  }

  saveDb();
}

// Run if called directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  initializeDatabase().catch(console.error);
}
