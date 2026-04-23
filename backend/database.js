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
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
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

  // ── stock_additions table (idempotent) ───────────────────────────────────
  try {
    database.run(`
      CREATE TABLE IF NOT EXISTS stock_additions (
        id               INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id       INTEGER NOT NULL,
        variant_id       INTEGER,
        material_lot_id  INTEGER,
        product_name     TEXT,
        color            TEXT,
        size             TEXT,
        quantity         REAL NOT NULL,
        unit             TEXT NOT NULL DEFAULT 'pcs',
        converted_meters REAL,
        addition_date    DATE NOT NULL DEFAULT (date('now')),
        notes            TEXT,
        added_by         TEXT DEFAULT 'admin',
        created_at       DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id)      REFERENCES products(id),
        FOREIGN KEY (variant_id)      REFERENCES variants(id),
        FOREIGN KEY (material_lot_id) REFERENCES material_lots(id)
      )
    `);
    console.log('✅ Migration: stock_additions table ready');
  } catch { /* already exists */ }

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

// ─────────────────────────────────────────────────────────────────────────────
// v4: Complete inventory reset with April 21 2026 stock + stock_additions log
// ─────────────────────────────────────────────────────────────────────────────
function _migrationV4(database) {
  const TODAY = '2026-04-21';
  const K = 1.62; // kg → meters for Fleece

  // Disable FK for safe wipe
  database.run('PRAGMA foreign_keys = OFF');

  // Preserve transaction display data then nullify FKs
  database.run(`UPDATE transaction_items SET product_name = COALESCE((SELECT name FROM products WHERE id = transaction_items.product_id), product_name) WHERE product_id IS NOT NULL`);
  database.run('UPDATE transaction_items SET product_id = NULL, variant_id = NULL');

  // Wipe all inventory
  database.run('DELETE FROM stock_additions');
  database.run('DELETE FROM material_lots');
  database.run('DELETE FROM piece_stock');
  database.run('DELETE FROM variants');
  database.run('DELETE FROM products');
  console.log('✅ v4: inventory wiped');

  // Seed product groups
  const PRODUCTS = [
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
    ['Fleece Material',          'm',   1],
  ];
  for (const [name, unit, is_material] of PRODUCTS) {
    database.run('INSERT INTO products (name, unit, is_material, price, stock_quantity) VALUES (?, ?, ?, 0, 0)', [name, unit, is_material]);
  }
  console.log('✅ v4: product groups seeded');

  const pid = (name) => {
    const r = database.exec(`SELECT id FROM products WHERE name='${name.replace(/'/g, "''")}'`);
    return r[0]?.values[0]?.[0] || null;
  };

  const addV = (productName, color, size, price, stock, unit) => {
    const productId = pid(productName);
    if (!productId) return null;
    database.run(`INSERT OR IGNORE INTO variants (product_id, color, size, price, stock_quantity, unit) VALUES (?, ?, ?, ?, ?, ?)`,
      [productId, color, size, price, stock, unit]);
    const r = database.exec(`SELECT id FROM variants WHERE product_id=${productId} AND color='${color.replace(/'/g,"''")}' AND size='${size.replace(/'/g,"''")}'`);
    return r[0]?.values[0]?.[0] || null;
  };

  const addSA = (productId, variantId, lotId, pName, color, size, qty, unit, convertedM, notes) => {
    database.run(
      `INSERT INTO stock_additions (product_id, variant_id, material_lot_id, product_name, color, size, quantity, unit, converted_meters, addition_date, notes, added_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'admin')`,
      [productId, variantId || null, lotId || null, pName, color || '', size || '', qty, unit, convertedM || null, TODAY, notes || null]
    );
  };

  const addLot = (productName, color, orig, rem, price, kg) => {
    const productId = pid(productName);
    if (!productId) return;
    database.run(
      `INSERT INTO material_lots (product_id, color, length_meters, remaining_meters, price_per_meter, location, status, kg_weight)
       VALUES (?, ?, ?, ?, ?, 'shop', ?, ?)`,
      [productId, color, orig, rem, price, rem > 0 ? 'active' : 'depleted', kg || null]
    );
    const lotId = database.exec('SELECT last_insert_rowid()')[0]?.values[0]?.[0];
    const isFleece = productName.includes('Fleece Material');
    addSA(productId, null, lotId, productName, color, '', isFleece ? kg : orig, isFleece ? 'kg' : 'm', isFleece ? orig : null, null);
  };

  // ── Sewing Thread (65 each) — sold: Black -3, Navy-599 -2, Royal Blue-549 -1 ──
  const stId = pid('Sewing Thread');
  const stData = [
    { color: 'White',          stock: 120,       initial: 120 },
    { color: 'Royal Blue-549', stock: 120 - 1,   initial: 120 },
    { color: 'Red-112',        stock: 120,       initial: 120 },
    { color: 'Black',          stock: 240 - 3,   initial: 240 },
    { color: 'Navy-599',       stock: 120 - 2,   initial: 120 },
    { color: 'Green-220',      stock: 120,       initial: 120 },
  ];
  for (const v of stData) {
    const vid = addV('Sewing Thread', v.color, '', 65, v.stock, 'pcs');
    if (vid) addSA(stId, vid, null, 'Sewing Thread', v.color, '', v.initial, 'pcs', null, null);
  }

  // ── Embroidery Thread (290 each) ─────────────────────────────────────────
  const etId = pid('Embroidery Thread');
  const etData = [
    { color: 'Black',          stock: 120, price: 290 },
    { color: 'Red-563',        stock: 120, price: 290 },
    { color: 'Royal Blue-693', stock: 80,  price: 290 },
    { color: 'Yellow-521',     stock: 120, price: 290 },
    { color: 'White-B242',     stock: 120, price: 290 },
  ];
  for (const v of etData) {
    const vid = addV('Embroidery Thread', v.color, '', v.price, v.stock, 'pcs');
    if (vid) addSA(etId, vid, null, 'Embroidery Thread', v.color, '', v.stock, 'pcs', null, null);
  }

  // ── Fleece Jacket Zip (20 each) — sold: White/32 -1 ──────────────────────
  const fjzId = pid('Fleece Jacket Zip');
  const fjzData = [
    { color: 'Royal Blue', size: '32', stock: 100,        initial: 100  },
    { color: 'Red',        size: '30', stock: 100,        initial: 100  },
    { color: 'Green',      size: '30', stock: 100,        initial: 100  },
    { color: 'Navy',       size: '32', stock: 100,        initial: 100  },
    { color: 'White',      size: '24', stock: 2300,       initial: 2300 },
    { color: 'White',      size: '26', stock: 700,        initial: 700  },
    { color: 'White',      size: '28', stock: 2000,       initial: 2000 },
    { color: 'White',      size: '30', stock: 2000,       initial: 2000 },
    { color: 'White',      size: '32', stock: 2040 - 1,   initial: 2040 },
  ];
  for (const v of fjzData) {
    const vid = addV('Fleece Jacket Zip', v.color, v.size, 20, v.stock, 'pcs');
    if (vid) addSA(fjzId, vid, null, 'Fleece Jacket Zip', v.color, v.size, v.initial, 'pcs', null, null);
  }

  // ── 1 Inch Elastic (230/roll, 50 rolls) ──────────────────────────────────
  const e1Id = pid('1 Inch Elastic');
  const e1Vid = addV('1 Inch Elastic', 'White', '', 230, 50, 'roll');
  if (e1Vid) addSA(e1Id, e1Vid, null, '1 Inch Elastic', 'White', '', 50, 'roll', null, null);

  // ── 1.5 Inch Elastic (280/roll, 50 rolls, sold 1) ────────────────────────
  const e15Id = pid('1.5 Inch Elastic');
  const e15Vid = addV('1.5 Inch Elastic', 'White', '', 280, 50 - 1, 'roll');
  if (e15Vid) addSA(e15Id, e15Vid, null, '1.5 Inch Elastic', 'White', '', 50, 'roll', null, null);

  // ── Neck Cord (8/m, 350/piece, 44m per piece × 75 = 3300m) ──────────────
  const ncId = pid('Neck Cord');
  const ncVid = addV('Neck Cord', '', '', 8, 75 * 44, 'm');
  if (ncId) {
    database.run('UPDATE products SET bulk_price = ?, bulk_qty = ?, bulk_label = ? WHERE id = ?', [350, 44, 'per piece (44m)', ncId]);
  }
  if (ncVid) addSA(ncId, ncVid, null, 'Neck Cord', '', '', 3300, 'm', null, '75 pieces × 44m');

  // ── Fleece Cord (8/m, 750/100m — 3×1000m + 1×600m = 3600m, sold 100m) ──
  const fcId = pid('Fleece Cord');
  const fcVid = addV('Fleece Cord', '', '', 8, 3600 - 100, 'm');
  if (fcId) {
    database.run('UPDATE products SET bulk_price = ?, bulk_qty = ?, bulk_label = ? WHERE id = ?', [750, 100, 'per 100m', fcId]);
  }
  if (fcVid) {
    for (const [initial, label] of [[1000, 'Roll 1 (1000m)'], [1000, 'Roll 2 (1000m)'], [1000, 'Roll 3 (1000m)'], [600, 'Roll 4 (600m)']]) {
      addSA(fcId, fcVid, null, 'Fleece Cord', '', '', initial, 'm', null, label);
    }
  }

  // ── Stoppers (5 each — 5 pkts × 500 = 2500) ─────────────────────────────
  const spId = pid('Stoppers');
  const spVid = addV('Stoppers', 'Black', '', 5, 2500, 'pcs');
  if (spVid) addSA(spId, spVid, null, 'Stoppers', 'Black', '', 2500, 'pcs', null, '5 packets × 500pcs');

  // ── Special Derrick Material (220/m) — sold: Red -12.25m, Navy -1.5m ─────
  for (const color of ['Red', 'Maroon', 'Royal Blue', 'Sky Blue', 'Green', 'Navy']) {
    addV('Special Derrick Material', color, '', 220, 0, 'm');
  }
  addLot('Special Derrick Material', 'Red',        63,   63 - 12.25, 220);
  addLot('Special Derrick Material', 'Red',        65,   65,         220);
  addLot('Special Derrick Material', 'Red',        62,   62,         220);
  addLot('Special Derrick Material', 'Maroon',     67,   67,         220);
  addLot('Special Derrick Material', 'Maroon',     63,   63,         220);
  addLot('Special Derrick Material', 'Maroon',     64,   64,         220);
  addLot('Special Derrick Material', 'Maroon',     62,   62,         220);
  addLot('Special Derrick Material', 'Royal Blue', 64,   64,         220);
  addLot('Special Derrick Material', 'Royal Blue', 64,   64,         220);
  addLot('Special Derrick Material', 'Royal Blue', 74,   74,         220);
  addLot('Special Derrick Material', 'Royal Blue', 74,   74,         220);
  addLot('Special Derrick Material', 'Royal Blue', 69,   69,         220);
  addLot('Special Derrick Material', 'Sky Blue',   62,   62,         220);
  addLot('Special Derrick Material', 'Sky Blue',   62,   62,         220);
  addLot('Special Derrick Material', 'Sky Blue',   61,   61,         220);
  addLot('Special Derrick Material', 'Sky Blue',   65,   65,         220);
  addLot('Special Derrick Material', 'Green',      63,   63,         220);
  addLot('Special Derrick Material', 'Green',      63,   63,         220);
  addLot('Special Derrick Material', 'Green',      63,   63,         220);
  addLot('Special Derrick Material', 'Green',      61,   61,         220);
  addLot('Special Derrick Material', 'Green',      61,   61,         220);
  addLot('Special Derrick Material', 'Navy',       63,   63 - 1.5,   220);
  addLot('Special Derrick Material', 'Navy',       54,   54,         220);
  addLot('Special Derrick Material', 'Navy',       62,   62,         220);
  addLot('Special Derrick Material', 'Navy',       62,   62,         220);
  addLot('Special Derrick Material', 'Navy',       61,   61,         220);
  addLot('Special Derrick Material', 'Navy',       63,   63,         220);
  addLot('Special Derrick Material', 'Navy',       63,   63,         220);
  addLot('Special Derrick Material', 'Navy',       61,   61,         220);
  console.log('✅ v4: Special Derrick Material seeded (29 lots)');

  // ── Normal Derrick (240/m) ────────────────────────────────────────────────
  addV('Normal Derrick', 'Navy', '', 240, 0, 'm');
  for (const m of [70, 69, 71, 73, 59]) addLot('Normal Derrick', 'Navy', m, m, 240);
  console.log('✅ v4: Normal Derrick seeded (5 lots)');

  // ── Fleece Material (460/m, input in kg) ─────────────────────────────────
  for (const color of ['Royal Blue','Red','Brown','Sky Blue','Purple','Green','Wine Red','Navy','Black','Maroon','Beige']) {
    addV('Fleece Material', color, '', 460, 0, 'm');
  }
  const fleeceLots = [
    { color: 'Royal Blue', kg: 24.6 }, { color: 'Red',      kg: 24   },
    { color: 'Red',        kg: 24   }, { color: 'Red',      kg: 23   },
    { color: 'Brown',      kg: 25.1 }, { color: 'Sky Blue', kg: 22.1 },
    { color: 'Sky Blue',   kg: 24.1 }, { color: 'Purple',   kg: 24.5 },
    { color: 'Green',      kg: 23.8 }, { color: 'Green',    kg: 24.3 },
    { color: 'Wine Red',   kg: 23.5 }, { color: 'Navy',     kg: 26.3 },
    { color: 'Black',      kg: 24.3 }, { color: 'Maroon',   kg: 24.2 },
    { color: 'Beige',      kg: 24   },
  ];
  for (const { color, kg } of fleeceLots) {
    const m = Math.round(kg * K * 10) / 10;
    addLot('Fleece Material', color, m, m, 460, kg);
  }
  console.log('✅ v4: Fleece Material seeded (15 lots)');

  // Rebind transaction_items to new product IDs
  database.run(`UPDATE transaction_items SET product_id = (SELECT id FROM products WHERE name = transaction_items.product_name) WHERE product_name IS NOT NULL AND product_name != ''`);
  console.log('✅ v4: transaction items rebound to new product IDs');

  database.run('PRAGMA foreign_keys = ON');
  console.log('✅ _migrationV4 complete');
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared wipe helper — called by both migration and the Settings reset endpoint
// ─────────────────────────────────────────────────────────────────────────────
export function wipeAllData(database) {
  database.run('PRAGMA foreign_keys = OFF');
  for (const t of [
    'transaction_items','transactions',
    'stock_additions','stock_movements',
    'material_lots','piece_stock','stock_transfers',
    'variants','products','customers',
  ]) {
    try { database.run(`DELETE FROM ${t}`); } catch {}
    try { database.run(`DELETE FROM sqlite_sequence WHERE name='${t}'`); } catch {}
  }
  database.run('PRAGMA foreign_keys = ON');
  console.log('✅ wipeAllData: all data cleared');
}

// ─────────────────────────────────────────────────────────────────────────────
// v6: Wipe all inventory, transactions, stock — bare-bone fresh start
// ─────────────────────────────────────────────────────────────────────────────
function _migrationV6(database) {
  wipeAllData(database);
  console.log('✅ v6: bare-bone start');
}

// v7: force another wipe for installs where v6 already ran with old data
function _migrationV7(database) {
  wipeAllData(database);
  console.log('✅ v7: bare-bone start (force re-wipe)');
}

// ─────────────────────────────────────────────────────────────────────────────
// v5: Fix material lot colours — re-seed Fleece, Special Derrick, Normal Derrick
//     with correct per-roll colours, dated 2026-04-12
// ─────────────────────────────────────────────────────────────────────────────
function _migrationV5(database) {
  const STOCK_DATE = '2026-04-12';
  const K = 1.62;

  const pid = (name) => {
    const r = database.exec(`SELECT id FROM products WHERE name='${name.replace(/'/g, "''")}'`);
    return r[0]?.values[0]?.[0] || null;
  };

  const fleeceId = pid('Fleece Material');
  const sdrkId   = pid('Special Derrick Material');
  const ndrkId   = pid('Normal Derrick');

  if (!fleeceId || !sdrkId || !ndrkId) {
    console.error('❌ v5: required products not found, skipping');
    return;
  }

  // Wipe existing lots + stock_additions for these products
  database.run(`DELETE FROM material_lots WHERE product_id IN (${fleeceId},${sdrkId},${ndrkId})`);
  database.run(`DELETE FROM stock_additions WHERE product_id IN (${fleeceId},${sdrkId},${ndrkId})`);
  console.log('✅ v5: wiped old lots and stock_additions');

  const addLot = (productId, pName, color, origM, remM, price, kg) => {
    database.run(
      `INSERT INTO material_lots
         (product_id, color, length_meters, remaining_meters, price_per_meter, location, status, kg_weight, created_at)
       VALUES (?, ?, ?, ?, ?, 'shop', ?, ?, ?)`,
      [productId, color, origM, remM, price, remM > 0 ? 'active' : 'depleted', kg || null, STOCK_DATE + ' 08:00:00']
    );
    const lotId = database.exec('SELECT last_insert_rowid()')[0]?.values[0]?.[0];
    const isFleece = productId === fleeceId;
    database.run(
      `INSERT INTO stock_additions
         (product_id, material_lot_id, product_name, color, quantity, unit, converted_meters, addition_date, added_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'admin')`,
      [productId, lotId, pName, color,
       isFleece ? kg : origM,
       isFleece ? 'kg' : 'm',
       isFleece ? origM : null,
       STOCK_DATE]
    );
    return lotId;
  };

  // ── Fleece Material — 15 rolls (remaining = original, no sales yet) ────────
  for (const { color, kg } of [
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
  ]) {
    const m = Math.round(kg * K * 10) / 10;
    addLot(fleeceId, 'Fleece Material', color, m, m, 460, kg);
  }
  console.log('✅ v5: 15 Fleece Material lots seeded (correct colors)');

  // ── Special Derrick Material — 29 rolls ────────────────────────────────────
  // Red lot 1:  63m orig → 50.75m rem (11m + 1.25m sold Apr 15)
  // Navy lot 1: 63m orig → 61.5m rem (1.5m sold Apr 16)
  let redLot1Id = null, navyLot1Id = null;
  let redSeen = false, navySeen = false;
  for (const { color, orig, rem } of [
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
    { color: 'Navy',       orig: 63, rem: 63 - 1.5 },
    { color: 'Navy',       orig: 54, rem: 54 },
    { color: 'Navy',       orig: 62, rem: 62 },
    { color: 'Navy',       orig: 62, rem: 62 },
    { color: 'Navy',       orig: 61, rem: 61 },
    { color: 'Navy',       orig: 63, rem: 63 },
    { color: 'Navy',       orig: 63, rem: 63 },
    { color: 'Navy',       orig: 61, rem: 61 },
  ]) {
    const lotId = addLot(sdrkId, 'Special Derrick Material', color, orig, rem, 220, null);
    if (color === 'Red'  && !redSeen)  { redLot1Id  = lotId; redSeen  = true; }
    if (color === 'Navy' && !navySeen) { navyLot1Id = lotId; navySeen = true; }
  }
  console.log('✅ v5: 29 Special Derrick lots seeded');

  // ── Normal Derrick — 5 rolls ───────────────────────────────────────────────
  for (const m of [70, 69, 71, 73, 59]) {
    addLot(ndrkId, 'Normal Derrick', 'Navy', m, m, 240, null);
  }
  console.log('✅ v5: 5 Normal Derrick lots seeded');

  // ── Re-link existing transactions to the new lot IDs ──────────────────────
  if (redLot1Id) {
    database.run(
      `UPDATE transaction_items SET lot_id = ?
       WHERE color = 'Red' AND transaction_id IN (
         SELECT id FROM transactions
         WHERE transaction_number IN ('TXN-20260415-0002','TXN-20260415-0003')
       )`,
      [redLot1Id]
    );
    console.log('✅ v5: Red Derrick sale items relinked to lot ' + redLot1Id);
  }
  if (navyLot1Id) {
    database.run(
      `UPDATE transaction_items SET lot_id = ?
       WHERE color = 'Navy' AND transaction_id IN (
         SELECT id FROM transactions WHERE transaction_number = 'TXN-20260416-0002'
       )`,
      [navyLot1Id]
    );
    console.log('✅ v5: Navy Derrick sale item relinked to lot ' + navyLot1Id);
  }

  console.log('✅ _migrationV5 complete');
}

export async function initializeDatabase() {
  const database = await getDb();

  // Create / update schema (idempotent)
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
  database.run(schema);

  // Run lightweight schema migrations first — this creates app_config and other tables
  runMigrations(database);

  // Now mark every old data-seeding migration as done so they never run
  const ALL_FLAGS = [
    'schema_variants_v1','real_inventory_v1','seed_cleanup_v1',
    'schema_variants_v2','schema_variants_v3',
    'schema_v4','schema_v5','schema_v6','schema_v7',
  ];
  for (const key of ALL_FLAGS) {
    database.run(`INSERT OR IGNORE INTO app_config (key, value) VALUES ('${key}', '1')`);
  }

  // Wipe everything on first launch of v1.1 — forces a clean start
  const v8Done = database.exec(
    `SELECT value FROM app_config WHERE key='schema_v8'`
  )[0]?.values[0]?.[0] === '1';
  if (!v8Done) {
    _migrationV6(database); // reuse wipe helper
    database.run(`INSERT OR REPLACE INTO app_config (key, value) VALUES ('schema_v8', '1')`);
    console.log('✅ v8: data wiped for clean v1.1 start');
  }

  saveDb();
  console.log('✅ Database ready');
}

// Run migrations on every server start (idempotent)
export async function runStartupMigrations() {
  const database = await getDb();
  runMigrations(database);

  saveDb();
}

// ─────────────────────────────────────────────────────────────────────────────
// Live database replacement — used by the Settings → Import DB feature
// ─────────────────────────────────────────────────────────────────────────────
export async function importDatabase(buffer) {
  if (!SQL) await getDb(); // ensure SQL engine is initialised
  const newDb = new SQL.Database(buffer);
  newDb.run('PRAGMA foreign_keys = ON');
  db = newDb;
  saveDb();
  console.log('✅ Database replaced via import');
}

// Run if called directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  initializeDatabase().catch(console.error);
}
