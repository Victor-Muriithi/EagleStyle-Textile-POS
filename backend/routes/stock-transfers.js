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

// GET /api/stock-transfers — list all transfers newest first
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const transfers = queryAll(db,
      `SELECT st.*, p.name as product_name
       FROM stock_transfers st
       JOIN products p ON st.product_id = p.id
       ORDER BY st.transferred_at DESC
       LIMIT 200`
    );
    res.json(transfers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/stock-transfers — transfer warehouse → shop
router.post('/', async (req, res) => {
  try {
    const { transfer_type, product_id, material_lot_id, quantity, notes, performed_by } = req.body;
    if (!transfer_type || !product_id) {
      return res.status(400).json({ error: 'transfer_type and product_id required' });
    }
    const db = await getDb();

    if (transfer_type === 'material') {
      // Move full material lot from warehouse to shop
      if (!material_lot_id) {
        return res.status(400).json({ error: 'material_lot_id required for material transfer' });
      }
      const lot = queryOne(db,
        "SELECT * FROM material_lots WHERE id = ? AND location = 'warehouse'",
        [Number(material_lot_id)]
      );
      if (!lot) {
        return res.status(404).json({ error: 'Lot not found in warehouse' });
      }
      db.run("UPDATE material_lots SET location = 'shop' WHERE id = ?", [Number(material_lot_id)]);
      db.run(
        `INSERT INTO stock_transfers
           (transfer_type, product_id, material_lot_id, color, quantity, notes, performed_by)
         VALUES ('material', ?, ?, ?, ?, ?, ?)`,
        [Number(product_id), Number(material_lot_id), lot.color, lot.remaining_meters, notes || null, performed_by || 'admin']
      );

    } else {
      // Move piece quantity from warehouse to shop
      if (!quantity || Number(quantity) <= 0) {
        return res.status(400).json({ error: 'quantity > 0 required for piece transfer' });
      }
      const qty = Number(quantity);
      const warehouseStock = queryOne(db,
        "SELECT * FROM piece_stock WHERE product_id = ? AND location = 'warehouse'",
        [Number(product_id)]
      );
      if (!warehouseStock || warehouseStock.quantity < qty) {
        return res.status(400).json({ error: 'Insufficient warehouse stock' });
      }

      // Deduct warehouse
      db.run(
        "UPDATE piece_stock SET quantity = quantity - ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ? AND location = 'warehouse'",
        [qty, Number(product_id)]
      );

      // Add to shop
      const shopStock = queryOne(db,
        "SELECT * FROM piece_stock WHERE product_id = ? AND location = 'shop'",
        [Number(product_id)]
      );
      if (shopStock) {
        db.run(
          "UPDATE piece_stock SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ? AND location = 'shop'",
          [qty, Number(product_id)]
        );
      } else {
        db.run(
          "INSERT INTO piece_stock (product_id, location, quantity) VALUES (?, 'shop', ?)",
          [Number(product_id), qty]
        );
      }

      // Keep products.stock_quantity in sync
      db.run('UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?', [qty, Number(product_id)]);

      db.run(
        `INSERT INTO stock_transfers
           (transfer_type, product_id, quantity, notes, performed_by)
         VALUES ('piece', ?, ?, ?, ?)`,
        [Number(product_id), qty, notes || null, performed_by || 'admin']
      );
    }

    saveDb();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
