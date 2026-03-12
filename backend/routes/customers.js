import express from 'express';
import { getDb, saveDb } from '../database.js';

const router = express.Router();

// GET /api/customers — list all customers with aggregated stats
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const result = db.exec(`
      SELECT
        c.id,
        c.name,
        c.phone,
        c.email,
        c.notes,
        c.created_at,
        COUNT(t.id) AS transaction_count,
        COALESCE(SUM(t.total), 0) AS total_spent
      FROM customers c
      LEFT JOIN transactions t ON t.customer_id = c.id
      GROUP BY c.id
      ORDER BY c.name ASC
    `);
    const rows = result[0]
      ? result[0].values.map((v) => ({
          id: v[0],
          name: v[1],
          phone: v[2],
          email: v[3],
          notes: v[4],
          created_at: v[5],
          transaction_count: v[6],
          total_spent: v[7],
        }))
      : [];
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/customers — create customer
router.post('/', async (req, res) => {
  try {
    const { name, phone, email, notes } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Customer name is required' });
    }
    const db = await getDb();
    db.run(
      `INSERT INTO customers (name, phone, email, notes) VALUES (?, ?, ?, ?)`,
      [name.trim(), phone || null, email || null, notes || null]
    );
    const idResult = db.exec('SELECT last_insert_rowid() as id');
    const id = idResult[0]?.values[0]?.[0];
    const row = db.exec('SELECT * FROM customers WHERE id = ?', [id]);
    saveDb();
    const c = row[0]?.values[0];
    res.status(201).json({
      id: c[0], name: c[1], phone: c[2], email: c[3], notes: c[4], created_at: c[5],
      transaction_count: 0, total_spent: 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/customers/:id — update customer
router.put('/:id', async (req, res) => {
  try {
    const { name, phone, email, notes } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Customer name is required' });
    }
    const db = await getDb();
    db.run(
      `UPDATE customers SET name = ?, phone = ?, email = ?, notes = ? WHERE id = ?`,
      [name.trim(), phone || null, email || null, notes || null, req.params.id]
    );
    saveDb();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/customers/:id — delete customer
router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    // Unlink transactions before deleting
    db.run(`UPDATE transactions SET customer_id = NULL WHERE customer_id = ?`, [req.params.id]);
    db.run(`DELETE FROM customers WHERE id = ?`, [req.params.id]);
    saveDb();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/customers/:id/transactions — transaction history for a customer
router.get('/:id/transactions', async (req, res) => {
  try {
    const db = await getDb();
    const result = db.exec(
      `SELECT id, transaction_number, transaction_date, subtotal, tax_amount, total, payment_method, customer_name
       FROM transactions WHERE customer_id = ?
       ORDER BY transaction_date DESC`,
      [req.params.id]
    );
    const rows = result[0]
      ? result[0].values.map((v) => ({
          id: v[0],
          transaction_number: v[1],
          transaction_date: v[2],
          subtotal: v[3],
          tax_amount: v[4],
          total: v[5],
          payment_method: v[6],
          customer_name: v[7],
        }))
      : [];
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
