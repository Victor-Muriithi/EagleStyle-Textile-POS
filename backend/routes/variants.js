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

// GET /api/variants?product_id=X
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const { product_id } = req.query;
    const sql = product_id
      ? 'SELECT * FROM variants WHERE product_id = ? ORDER BY color, size'
      : 'SELECT * FROM variants ORDER BY product_id, color, size';
    const params = product_id ? [Number(product_id)] : [];
    res.json(queryAll(db, sql, params));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch variants' });
  }
});

// POST /api/variants
router.post('/', async (req, res) => {
  try {
    const { product_id, color = '', size = '', price, stock_quantity = 0, unit, color_code } = req.body;
    if (!product_id || price === undefined) {
      return res.status(400).json({ error: 'product_id and price are required' });
    }
    const db = await getDb();

    // Check product exists
    const product = queryOne(db, 'SELECT * FROM products WHERE id = ?', [Number(product_id)]);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    // Check for duplicate
    const existing = queryOne(db,
      'SELECT id FROM variants WHERE product_id = ? AND color = ? AND size = ?',
      [Number(product_id), color, size]
    );
    if (existing) return res.status(409).json({ error: 'A variant with this color and size already exists for this item' });

    db.run(
      `INSERT INTO variants (product_id, color, size, price, stock_quantity, unit, color_code)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [Number(product_id), color, size, Number(price), Number(stock_quantity) || 0, unit || product.unit || 'pcs', color_code || null]
    );
    const rowidRes = db.exec('SELECT last_insert_rowid()');
    const newId = rowidRes[0]?.values[0]?.[0];
    saveDb();
    const variant = newId ? queryOne(db, 'SELECT * FROM variants WHERE id = ?', [newId]) : null;
    if (!variant) return res.status(500).json({ error: 'Failed to retrieve created variant' });
    res.status(201).json(variant);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create variant' });
  }
});

// PUT /api/variants/:id
router.put('/:id', async (req, res) => {
  try {
    const { color, size, price, stock_quantity, unit, color_code } = req.body;
    const db = await getDb();
    const existing = queryOne(db, 'SELECT * FROM variants WHERE id = ?', [Number(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Variant not found' });

    db.run(
      `UPDATE variants SET
         color = COALESCE(?, color),
         size = COALESCE(?, size),
         price = COALESCE(?, price),
         stock_quantity = COALESCE(?, stock_quantity),
         unit = COALESCE(?, unit),
         color_code = COALESCE(?, color_code)
       WHERE id = ?`,
      [
        color ?? null, size ?? null,
        price !== undefined ? Number(price) : null,
        stock_quantity !== undefined ? Number(stock_quantity) : null,
        unit ?? null,
        color_code ?? null,
        Number(req.params.id),
      ]
    );
    saveDb();
    res.json(queryOne(db, 'SELECT * FROM variants WHERE id = ?', [Number(req.params.id)]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update variant' });
  }
});

// POST /api/variants/:id/add-stock
router.post('/:id/add-stock', async (req, res) => {
  try {
    const { quantity, reason, performed_by, stock_date } = req.body;
    if (!quantity || Number(quantity) <= 0) {
      return res.status(400).json({ error: 'quantity must be positive' });
    }
    const db = await getDb();
    const variant = queryOne(db, 'SELECT * FROM variants WHERE id = ?', [Number(req.params.id)]);
    if (!variant) return res.status(404).json({ error: 'Variant not found' });

    const before = variant.stock_quantity;
    const after = before + Number(quantity);
    db.run('UPDATE variants SET stock_quantity = ? WHERE id = ?', [after, variant.id]);

    // Record stock movement
    db.run(
      `INSERT INTO stock_movements
         (product_id, movement_type, quantity_change, quantity_before, quantity_after, reason, performed_by)
       VALUES (?, 'adjustment_add', ?, ?, ?, ?, ?)`,
      [variant.product_id, Number(quantity), before, after, reason || 'Stock In', performed_by || 'admin']
    );

    // Auto-create stock_addition record
    const addDate = stock_date ? stock_date.slice(0, 10) : new Date().toISOString().slice(0, 10);
    try {
      const product = queryOne(db, 'SELECT * FROM products WHERE id = ?', [variant.product_id]);
      db.run(
        `INSERT INTO stock_additions
           (product_id, variant_id, product_name, color, size, quantity, unit, addition_date, added_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [variant.product_id, variant.id, product?.name || null,
         variant.color || '', variant.size || '',
         Number(quantity), variant.unit || 'pcs', addDate, performed_by || 'admin']
      );
    } catch { /* stock_additions table may not exist yet */ }

    saveDb();
    res.json(queryOne(db, 'SELECT * FROM variants WHERE id = ?', [variant.id]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add stock' });
  }
});

// POST /api/variants/:id/remove-stock
router.post('/:id/remove-stock', async (req, res) => {
  try {
    const { quantity, reason, performed_by } = req.body;
    if (!quantity || Number(quantity) <= 0) {
      return res.status(400).json({ error: 'quantity must be positive' });
    }
    const db = await getDb();
    const variant = queryOne(db, 'SELECT * FROM variants WHERE id = ?', [Number(req.params.id)]);
    if (!variant) return res.status(404).json({ error: 'Variant not found' });

    const before = variant.stock_quantity;
    const after  = Math.max(0, before - Number(quantity));
    db.run('UPDATE variants SET stock_quantity = ? WHERE id = ?', [after, variant.id]);

    db.run(
      `INSERT INTO stock_movements
         (product_id, movement_type, quantity_change, quantity_before, quantity_after, reason, performed_by)
       VALUES (?, 'adjustment_remove', ?, ?, ?, ?, ?)`,
      [variant.product_id, -Number(quantity), before, after, reason || 'Stock Out', performed_by || 'admin']
    );
    saveDb();
    res.json(queryOne(db, 'SELECT * FROM variants WHERE id = ?', [variant.id]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to remove stock' });
  }
});

// DELETE /api/variants/:id
router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const existing = queryOne(db, 'SELECT * FROM variants WHERE id = ?', [Number(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Variant not found' });
    db.run('DELETE FROM variants WHERE id = ?', [Number(req.params.id)]);
    saveDb();
    res.json({ message: 'Variant deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete variant' });
  }
});

export default router;
