import express from 'express';
import { getDb, saveDb } from '../database.js';

const router = express.Router();

function queryAll(db, sql, params = []) {
  const stmt = db.prepare(sql);
  if (params.length) stmt.bind(params);
  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

function queryOne(db, sql, params = []) {
  const results = queryAll(db, sql, params);
  return results[0] || null;
}

// POST /api/transactions - Create new transaction
router.post('/', async (req, res) => {
  try {
    const {
      items, payment_method, customer_name, performed_by,
      status, payment_reference, transaction_date,
      subtotal: frontendSubtotal, tax_amount: frontendTax, total: frontendTotal,
    } = req.body;
    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'Items required' });
    }

    const db = await getDb();

    // Use frontend-calculated totals if provided, otherwise calculate at 8%
    let subtotal, tax_amount, total;
    if (frontendSubtotal !== undefined && frontendTotal !== undefined) {
      subtotal = frontendSubtotal;
      tax_amount = frontendTax || 0;
      total = frontendTotal;
    } else {
      const TAX_RATE = 0.16;
      subtotal = 0;
      for (const item of items) subtotal += item.unit_price * item.quantity;
      tax_amount = Math.round(subtotal * TAX_RATE * 100) / 100;
      total = Math.round((subtotal + tax_amount) * 100) / 100;
    }

    // Use provided date or today — supports historical/manual transactions
    const txnDate = transaction_date ? new Date(transaction_date) : new Date();
    const dateStr = txnDate.toISOString().slice(0, 10).replace(/-/g, '');
    const isoDate = transaction_date
      ? (transaction_date.includes('T') ? transaction_date : transaction_date + 'T12:00:00.000Z')
      : new Date().toISOString();

    const countResult = queryOne(db,
      "SELECT COUNT(*) as count FROM transactions WHERE transaction_number LIKE ?",
      [`TXN-${dateStr}%`]
    );
    const num = ((countResult?.count || 0) + 1).toString().padStart(4, '0');
    const transaction_number = `TXN-${dateStr}-${num}`;

    const txnStatus = status || 'completed';

    // Insert transaction
    db.run(
      `INSERT INTO transactions (transaction_number, transaction_date, subtotal, tax_amount, total, payment_method, payment_reference, status, customer_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [transaction_number, isoDate, subtotal, tax_amount, total, payment_method || 'Cash', payment_reference || null, txnStatus, customer_name || null]
    );

    const txn = queryOne(db, 'SELECT * FROM transactions WHERE rowid = last_insert_rowid()');
    const txnId = txn.id;

    // Insert items, update stock, and record stock movements
    for (const item of items) {
      const line_total = item.unit_price * item.quantity;
      const itemColor = item.color || null;
      const itemLocation = item.location || 'shop';

      // Fetch stored product_name to persist in transaction item (history resilience)
      const productRow = queryOne(db, 'SELECT name FROM products WHERE id = ?', [item.product_id]);
      const storedName = productRow?.name || item.product_name || null;

      db.run(
        `INSERT INTO transaction_items
           (transaction_id, product_id, variant_id, product_name, quantity, unit_price, line_total, lot_id, color, size, location, sale_mode)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [txnId, item.product_id, item.variant_id || null, storedName,
         item.quantity, item.unit_price, line_total,
         item.lot_id || null, itemColor, item.size || null, itemLocation, item.sale_mode || 'unit']
      );

      if (item.lot_id) {
        // ── Specific lot deduction (legacy path) ──────────────────────────
        const lot = queryOne(db, 'SELECT * FROM material_lots WHERE id = ?', [item.lot_id]);
        if (lot) {
          const newRemaining = Math.max(0, lot.remaining_meters - item.quantity);
          const newStatus = newRemaining <= 0 ? 'depleted' : 'active';
          db.run('UPDATE material_lots SET remaining_meters = ?, status = ? WHERE id = ?',
            [newRemaining, newStatus, item.lot_id]);
          db.run(
            `INSERT INTO stock_movements
               (product_id, movement_type, quantity_change, quantity_before, quantity_after, reference, reason, performed_by)
             VALUES (?, 'sale', ?, ?, ?, ?, 'Material sale', ?)`,
            [item.product_id, -item.quantity, lot.remaining_meters, newRemaining, transaction_number, performed_by || 'cashier']
          );
        }
      } else if (item.is_material) {
        // ── FIFO deduction across lots by color ───────────────────────────
        const activeLots = queryAll(db,
          `SELECT * FROM material_lots
           WHERE product_id = ? AND color = ? AND status = 'active'
           ORDER BY created_at ASC`,
          [item.product_id, itemColor]
        );
        let toDeduct = item.quantity;
        for (const lot of activeLots) {
          if (toDeduct <= 0) break;
          const take = Math.min(toDeduct, lot.remaining_meters);
          const newRemaining = lot.remaining_meters - take;
          const newStatus = newRemaining <= 0 ? 'depleted' : 'active';
          db.run('UPDATE material_lots SET remaining_meters = ?, status = ? WHERE id = ?',
            [newRemaining, newStatus, lot.id]);
          db.run(
            `INSERT INTO stock_movements
               (product_id, movement_type, quantity_change, quantity_before, quantity_after, reference, reason, performed_by)
             VALUES (?, 'sale', ?, ?, ?, ?, 'Material sale (FIFO)', ?)`,
            [item.product_id, -take, lot.remaining_meters, newRemaining, transaction_number, performed_by || 'cashier']
          );
          toDeduct -= take;
        }
      } else if (item.variant_id) {
        // ── New variant-based stock deduction ─────────────────────────────
        const variant = queryOne(db, 'SELECT * FROM variants WHERE id = ?', [item.variant_id]);
        if (variant) {
          const qty_before = variant.stock_quantity;
          const qty_after  = Math.max(0, qty_before - item.quantity);
          db.run('UPDATE variants SET stock_quantity = ? WHERE id = ?', [qty_after, item.variant_id]);
          db.run(
            `INSERT INTO stock_movements
               (product_id, movement_type, quantity_change, quantity_before, quantity_after, reference, reason, performed_by)
             VALUES (?, 'sale', ?, ?, ?, ?, 'Sale transaction', ?)`,
            [item.product_id, -item.quantity, qty_before, qty_after, transaction_number, performed_by || 'cashier']
          );
        }
      } else {
        // ── Legacy piece stock deduction (piece_stock table) ──────────────
        const ps = queryOne(db,
          'SELECT * FROM piece_stock WHERE product_id = ? AND location = ?',
          [item.product_id, itemLocation]
        );
        if (ps) {
          const newQty = Math.max(0, ps.quantity - item.quantity);
          db.run(
            'UPDATE piece_stock SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ? AND location = ?',
            [newQty, item.product_id, itemLocation]
          );
          db.run(
            `INSERT INTO stock_movements
               (product_id, movement_type, quantity_change, quantity_before, quantity_after, reference, reason, performed_by)
             VALUES (?, 'sale', ?, ?, ?, ?, 'Sale transaction', ?)`,
            [item.product_id, -item.quantity, ps.quantity, newQty, transaction_number, performed_by || 'cashier']
          );
        }
      }
    }

    saveDb();

    // Fetch complete transaction with items
    const transaction = queryOne(db, 'SELECT * FROM transactions WHERE id = ?', [txnId]);
    const txnItems = queryAll(db,
      `SELECT ti.*,
              COALESCE(ti.product_name, p.name) as product_name,
              COALESCE(ti.color, ml.color, v.color, p.color) as color,
              COALESCE(ti.size, v.size) as size,
              p.unit, p.is_material,
              COALESCE(ti.location, 'shop') as location,
              COALESCE(ti.sale_mode, 'unit') as sale_mode
       FROM transaction_items ti
       LEFT JOIN products p ON ti.product_id = p.id
       LEFT JOIN variants v ON ti.variant_id = v.id
       LEFT JOIN material_lots ml ON ti.lot_id = ml.id
       WHERE ti.transaction_id = ?`,
      [txnId]
    );

    res.status(201).json({ ...transaction, items: txnItems });
  } catch (error) {
    console.error('Error creating transaction:', error);
    res.status(500).json({ error: 'Failed to create transaction' });
  }
});

// GET /api/transactions - List all transactions
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const transactions = queryAll(db, 'SELECT * FROM transactions ORDER BY transaction_date DESC');
    res.json(transactions);
  } catch (error) {
    console.error('Error fetching transactions:', error);
    res.status(500).json({ error: 'Failed to fetch transactions' });
  }
});

// GET /api/transactions/:id - Get transaction details
router.get('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const transaction = queryOne(db, 'SELECT * FROM transactions WHERE id = ?', [Number(req.params.id)]);
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });
    const items = queryAll(db,
      `SELECT ti.*,
              COALESCE(ti.product_name, p.name) as product_name,
              COALESCE(ti.color, ml.color, v.color, p.color) as color,
              COALESCE(ti.size, v.size) as size,
              p.unit, p.is_material,
              COALESCE(ti.location, 'shop') as location,
              COALESCE(ti.sale_mode, 'unit') as sale_mode
       FROM transaction_items ti
       LEFT JOIN products p ON ti.product_id = p.id
       LEFT JOIN variants v ON ti.variant_id = v.id
       LEFT JOIN material_lots ml ON ti.lot_id = ml.id
       WHERE ti.transaction_id = ?`,
      [Number(req.params.id)]
    );
    res.json({ ...transaction, items });
  } catch (error) {
    console.error('Error fetching transaction:', error);
    res.status(500).json({ error: 'Failed to fetch transaction' });
  }
});

// PATCH /api/transactions/:id - Update status / payment reference
router.patch('/:id', async (req, res) => {
  try {
    const { status, payment_reference } = req.body;
    const db = await getDb();
    const txn = queryOne(db, 'SELECT * FROM transactions WHERE id = ?', [Number(req.params.id)]);
    if (!txn) return res.status(404).json({ error: 'Transaction not found' });
    db.run(
      `UPDATE transactions SET
         status = COALESCE(?, status),
         payment_reference = COALESCE(?, payment_reference)
       WHERE id = ?`,
      [status || null, payment_reference || null, Number(req.params.id)]
    );
    saveDb();
    const updated = queryOne(db, 'SELECT * FROM transactions WHERE id = ?', [Number(req.params.id)]);
    res.json(updated);
  } catch (error) {
    console.error('Error updating transaction:', error);
    res.status(500).json({ error: 'Failed to update transaction' });
  }
});

// DELETE /api/transactions/:id — hard delete a transaction and its line items
router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const txn = queryOne(db, 'SELECT * FROM transactions WHERE id = ?', [Number(req.params.id)]);
    if (!txn) return res.status(404).json({ error: 'Transaction not found' });
    db.run('DELETE FROM transaction_items WHERE transaction_id = ?', [Number(req.params.id)]);
    db.run('DELETE FROM transactions WHERE id = ?', [Number(req.params.id)]);
    saveDb();
    res.json({ message: 'Transaction deleted' });
  } catch (error) {
    console.error('Error deleting transaction:', error);
    res.status(500).json({ error: 'Failed to delete transaction' });
  }
});

export default router;
