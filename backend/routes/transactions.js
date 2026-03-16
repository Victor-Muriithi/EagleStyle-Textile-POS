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
      status, payment_reference,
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
      const TAX_RATE = 0.08;
      subtotal = 0;
      for (const item of items) subtotal += item.unit_price * item.quantity;
      tax_amount = Math.round(subtotal * TAX_RATE * 100) / 100;
      total = Math.round((subtotal + tax_amount) * 100) / 100;
    }

    // Generate transaction number
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const countResult = queryOne(db,
      "SELECT COUNT(*) as count FROM transactions WHERE transaction_number LIKE ?",
      [`TXN-${dateStr}%`]
    );
    const num = ((countResult?.count || 0) + 1).toString().padStart(4, '0');
    const transaction_number = `TXN-${dateStr}-${num}`;

    const txnStatus = status || 'completed';

    // Insert transaction
    db.run(
      `INSERT INTO transactions (transaction_number, subtotal, tax_amount, total, payment_method, payment_reference, status, customer_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [transaction_number, subtotal, tax_amount, total, payment_method || 'Cash', payment_reference || null, txnStatus, customer_name || null]
    );

    const txn = queryOne(db, 'SELECT * FROM transactions WHERE rowid = last_insert_rowid()');
    const txnId = txn.id;

    // Insert items, update stock, and record stock movements
    for (const item of items) {
      const line_total = item.unit_price * item.quantity;
      db.run(
        `INSERT INTO transaction_items (transaction_id, product_id, quantity, unit_price, line_total)
         VALUES (?, ?, ?, ?, ?)`,
        [txnId, item.product_id, item.quantity, item.unit_price, line_total]
      );

      // Get current stock before deduction
      const product = queryOne(db, 'SELECT stock_quantity FROM products WHERE id = ?', [item.product_id]);
      const qty_before = product ? product.stock_quantity : 0;
      const qty_after = Math.max(0, qty_before - item.quantity);

      db.run(
        `UPDATE products SET stock_quantity = ? WHERE id = ?`,
        [qty_after, item.product_id]
      );

      // Record stock movement for audit trail
      db.run(
        `INSERT INTO stock_movements
          (product_id, movement_type, quantity_change, quantity_before, quantity_after, reference, reason, performed_by)
         VALUES (?, 'sale', ?, ?, ?, ?, 'Sale transaction', ?)`,
        [item.product_id, -item.quantity, qty_before, qty_after, transaction_number, performed_by || 'cashier']
      );
    }

    saveDb();

    // Fetch complete transaction with items
    const transaction = queryOne(db, 'SELECT * FROM transactions WHERE id = ?', [txnId]);
    const txnItems = queryAll(db,
      `SELECT ti.*, p.name as product_name, p.color, p.sku
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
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
      `SELECT ti.*, p.name as product_name, p.color, p.sku
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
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

export default router;
