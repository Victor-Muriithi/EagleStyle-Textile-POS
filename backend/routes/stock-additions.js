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

// GET /api/stock-additions?product_id=X[&variant_id=Y][&color=C]
router.get('/', async (req, res) => {
  try {
    const { product_id, variant_id, color } = req.query;
    if (!product_id) return res.status(400).json({ error: 'product_id required' });
    const db = await getDb();
    const where = ['sa.product_id = ?'];
    const params = [Number(product_id)];
    if (variant_id) { where.push('sa.variant_id = ?');  params.push(Number(variant_id)); }
    if (color !== undefined) { where.push('sa.color = ?'); params.push(color); }
    const additions = queryAll(db,
      `SELECT sa.* FROM stock_additions sa
       WHERE ${where.join(' AND ')}
       ORDER BY sa.addition_date DESC, sa.created_at DESC`,
      params
    );
    res.json(additions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/stock-additions/:id  — reverse stock then delete record
router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const addition = queryOne(db, 'SELECT * FROM stock_additions WHERE id = ?', [Number(req.params.id)]);
    if (!addition) return res.status(404).json({ error: 'Record not found' });

    // Piece item: subtract quantity from variant stock
    if (addition.variant_id && !addition.material_lot_id) {
      const variant = queryOne(db, 'SELECT * FROM variants WHERE id = ?', [addition.variant_id]);
      if (variant) {
        const before = variant.stock_quantity;
        const after  = Math.max(0, before - addition.quantity);
        db.run('UPDATE variants SET stock_quantity = ? WHERE id = ?', [after, variant.id]);
        db.run(
          `INSERT INTO stock_movements
             (product_id, movement_type, quantity_change, quantity_before, quantity_after, reason, performed_by)
           VALUES (?, 'adjustment_remove', ?, ?, ?, 'Stock addition deleted', 'admin')`,
          [addition.product_id, -addition.quantity, before, after]
        );
      }
    }

    // Delete stock_addition FIRST (FK points material_lot → would block lot delete)
    db.run('DELETE FROM stock_additions WHERE id = ?', [Number(req.params.id)]);

    // Material lot: delete the whole lot
    if (addition.material_lot_id) {
      db.run('DELETE FROM material_lots WHERE id = ?', [addition.material_lot_id]);
    }

    saveDb();
    res.json({ message: 'Deleted and stock reversed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
