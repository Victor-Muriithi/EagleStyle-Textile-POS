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

// GET /api/stock-movements?product_id=X&limit=50
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const { product_id, limit = 100 } = req.query;

    let sql = `
      SELECT sm.*, COALESCE(p.name, 'Unknown') as product_name, p.color
      FROM stock_movements sm
      LEFT JOIN products p ON sm.product_id = p.id
    `;
    const params = [];

    if (product_id) {
      sql += ' WHERE sm.product_id = ?';
      params.push(Number(product_id));
    }

    sql += ` ORDER BY sm.created_at DESC LIMIT ?`;
    params.push(Number(limit));

    const movements = queryAll(db, sql, params);
    res.json(movements);
  } catch (error) {
    console.error('Error fetching stock movements:', error);
    res.status(500).json({ error: 'Failed to fetch stock movements' });
  }
});

// POST /api/stock-movements — manual stock adjustment
router.post('/', async (req, res) => {
  try {
    const { product_id, movement_type, quantity_change, reason, performed_by } = req.body;

    if (!product_id || quantity_change === undefined || !movement_type) {
      return res.status(400).json({ error: 'product_id, movement_type, and quantity_change are required' });
    }

    const db = await getDb();
    const product = queryOne(db, 'SELECT * FROM products WHERE id = ?', [Number(product_id)]);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const quantity_before = product.stock_quantity;
    const quantity_after = Math.max(0, quantity_before + Number(quantity_change));

    // Update stock
    db.run('UPDATE products SET stock_quantity = ? WHERE id = ?', [quantity_after, Number(product_id)]);

    // Record movement
    db.run(
      `INSERT INTO stock_movements
        (product_id, movement_type, quantity_change, quantity_before, quantity_after, reason, performed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(product_id),
        movement_type,
        Number(quantity_change),
        quantity_before,
        quantity_after,
        reason || null,
        performed_by || 'system',
      ]
    );

    saveDb();

    const updatedProduct = queryOne(db, 'SELECT * FROM products WHERE id = ?', [Number(product_id)]);
    res.status(201).json({ product: updatedProduct, quantity_before, quantity_after });
  } catch (error) {
    console.error('Error creating stock movement:', error);
    res.status(500).json({ error: 'Failed to create stock movement' });
  }
});

export default router;
