import express from 'express';
import { getDb, saveDb } from '../database.js';

const router = express.Router();

function queryAll(db, sql, params = []) {
  const stmt = db.prepare(sql);
  if (params.length) stmt.bind(params);
  const results = [];
  while (stmt.step()) results.push(stmt.getAsObject());
  stmt.free();
  return results;
}

function queryOne(db, sql, params = []) {
  return queryAll(db, sql, params)[0] || null;
}

// GET /api/piece-stock — list stock entries with product info
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const { product_id, location } = req.query;
    const where = ['(p.is_material = 0 OR p.is_material IS NULL)'];
    const params = [];
    if (product_id) { where.push('ps.product_id = ?'); params.push(Number(product_id)); }
    if (location)   { where.push('ps.location = ?');   params.push(location); }

    const stock = queryAll(db,
      `SELECT ps.*, p.name as product_name, p.category, p.color, p.price, p.unit, p.sku
       FROM piece_stock ps
       JOIN products p ON ps.product_id = p.id
       WHERE ${where.join(' AND ')}
       ORDER BY p.category, p.name, p.color, ps.location`,
      params
    );
    res.json(stock);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/piece-stock/receive — add stock to a location
router.post('/receive', async (req, res) => {
  try {
    const { product_id, location, quantity, performed_by } = req.body;
    if (!product_id || !location || !quantity || Number(quantity) <= 0) {
      return res.status(400).json({ error: 'product_id, location, and quantity > 0 required' });
    }
    const qty = Number(quantity);
    const db = await getDb();

    const existing = queryOne(db,
      'SELECT * FROM piece_stock WHERE product_id = ? AND location = ?',
      [Number(product_id), location]
    );
    if (existing) {
      db.run(
        'UPDATE piece_stock SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ? AND location = ?',
        [qty, Number(product_id), location]
      );
    } else {
      db.run(
        'INSERT INTO piece_stock (product_id, location, quantity) VALUES (?, ?, ?)',
        [Number(product_id), location, qty]
      );
    }

    // Keep products.stock_quantity in sync for shop location (backward compat with reports)
    if (location === 'shop') {
      db.run('UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?', [qty, Number(product_id)]);
    }

    // Audit trail
    const product = queryOne(db, 'SELECT stock_quantity FROM products WHERE id = ?', [Number(product_id)]);
    db.run(
      `INSERT INTO stock_movements
         (product_id, movement_type, quantity_change, quantity_before, quantity_after, reason, performed_by)
       VALUES (?, 'adjustment_add', ?, ?, ?, ?, ?)`,
      [
        Number(product_id), qty,
        (product?.stock_quantity || 0) - (location === 'shop' ? qty : 0),
        product?.stock_quantity || 0,
        `Stock intake (${location})`,
        performed_by || 'admin',
      ]
    );

    saveDb();
    const updated = queryOne(db,
      'SELECT * FROM piece_stock WHERE product_id = ? AND location = ?',
      [Number(product_id), location]
    );
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/piece-stock/deduct — remove stock from a location (manual adjustment)
router.post('/deduct', async (req, res) => {
  try {
    const { product_id, location, quantity, reason, performed_by } = req.body;
    if (!product_id || !location || !quantity || Number(quantity) <= 0) {
      return res.status(400).json({ error: 'product_id, location, and quantity > 0 required' });
    }
    const qty = Number(quantity);
    const db = await getDb();

    const existing = queryOne(db,
      'SELECT * FROM piece_stock WHERE product_id = ? AND location = ?',
      [Number(product_id), location]
    );
    if (!existing) {
      return res.status(404).json({ error: 'No stock found for this product at this location' });
    }

    const newQty = Math.max(0, existing.quantity - qty);
    db.run(
      'UPDATE piece_stock SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ? AND location = ?',
      [newQty, Number(product_id), location]
    );

    if (location === 'shop') {
      db.run('UPDATE products SET stock_quantity = ? WHERE id = ?', [newQty, Number(product_id)]);
    }

    db.run(
      `INSERT INTO stock_movements
         (product_id, movement_type, quantity_change, quantity_before, quantity_after, reason, performed_by)
       VALUES (?, 'adjustment_remove', ?, ?, ?, ?, ?)`,
      [
        Number(product_id), -qty,
        existing.quantity, newQty,
        reason || 'Manual deduction',
        performed_by || 'admin',
      ]
    );

    saveDb();
    res.json({ product_id, location, previous: existing.quantity, current: newQty });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
