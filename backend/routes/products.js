import express from 'express';
import { getDb, saveDb } from '../database.js';

const router = express.Router();

function queryAll(db, sql, params = []) {
  const stmt = db.prepare(sql);
  if (params.length) stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function queryOne(db, sql, params = []) {
  return queryAll(db, sql, params)[0] || null;
}

// GET /api/products — list products with their variants embedded
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const products = queryAll(db, 'SELECT id, name, unit, is_material, created_at FROM products ORDER BY name');
    const variants = queryAll(db, 'SELECT * FROM variants ORDER BY product_id, color, size');
    const variantsByProduct = {};
    for (const v of variants) {
      if (!variantsByProduct[v.product_id]) variantsByProduct[v.product_id] = [];
      variantsByProduct[v.product_id].push(v);
    }
    const result = products.map(p => ({ ...p, variants: variantsByProduct[p.id] || [] }));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// GET /api/products/:id
router.get('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const product = queryOne(db, 'SELECT id, name, unit, is_material FROM products WHERE id = ?', [Number(req.params.id)]);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    const variants = queryAll(db, 'SELECT * FROM variants WHERE product_id = ? ORDER BY color, size', [Number(req.params.id)]);
    res.json({ ...product, variants });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// POST /api/products — create product group only (name + unit + is_material)
router.post('/', async (req, res) => {
  try {
    const { name, unit = 'pcs', is_material = 0 } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Name is required' });

    const db = await getDb();
    const existing = queryOne(db, 'SELECT id FROM products WHERE name = ?', [name.trim()]);
    if (existing) return res.status(409).json({ error: 'An item with this name already exists' });

    db.run(
      'INSERT INTO products (name, unit, is_material, price, stock_quantity) VALUES (?, ?, ?, 0, 0)',
      [name.trim(), unit, is_material ? 1 : 0]
    );
    const rowidRes = db.exec('SELECT last_insert_rowid()');
    const newId = rowidRes[0]?.values[0]?.[0];
    saveDb();
    const product = newId ? queryOne(db, 'SELECT id, name, unit, is_material FROM products WHERE id = ?', [newId]) : null;
    if (!product) return res.status(500).json({ error: 'Failed to retrieve created product' });
    res.status(201).json({ ...product, variants: [] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// PUT /api/products/:id — update name / unit
router.put('/:id', async (req, res) => {
  try {
    const { name, unit } = req.body;
    const db = await getDb();
    const existing = queryOne(db, 'SELECT * FROM products WHERE id = ?', [Number(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Product not found' });
    db.run(
      'UPDATE products SET name = COALESCE(?, name), unit = COALESCE(?, unit) WHERE id = ?',
      [name?.trim() || null, unit || null, Number(req.params.id)]
    );
    saveDb();
    const updated = queryOne(db, 'SELECT id, name, unit, is_material FROM products WHERE id = ?', [Number(req.params.id)]);
    const variants = queryAll(db, 'SELECT * FROM variants WHERE product_id = ? ORDER BY color, size', [Number(req.params.id)]);
    res.json({ ...updated, variants });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// DELETE /api/products/:id — deletes product + all variants (CASCADE)
router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const existing = queryOne(db, 'SELECT * FROM products WHERE id = ?', [Number(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Product not found' });
    db.run('DELETE FROM variants WHERE product_id = ?', [Number(req.params.id)]);
    db.run('DELETE FROM products WHERE id = ?', [Number(req.params.id)]);
    saveDb();
    res.json({ message: 'Item and all variants deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

export default router;
