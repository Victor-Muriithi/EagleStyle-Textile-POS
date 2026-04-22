import express from 'express';
import { getDb, saveDb, importDatabase } from '../database.js';

const router = express.Router();

const WIPE_TABLES = [
  'transaction_items', 'transactions',
  'stock_additions', 'stock_movements',
  'material_lots', 'piece_stock', 'stock_transfers',
  'variants', 'products', 'customers',
];

// GET /api/settings/export
router.get('/export', async (req, res) => {
  try {
    const db = await getDb();
    saveDb();
    const data   = db.export();
    const buffer = Buffer.from(data);
    const date   = new Date().toISOString().slice(0, 10);
    res.set({
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="textile-pos-${date}.db"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/settings/import
router.post(
  '/import',
  express.raw({ type: 'application/octet-stream', limit: '200mb' }),
  async (req, res) => {
    try {
      if (!req.body || req.body.length === 0)
        return res.status(400).json({ error: 'No database file received' });
      await importDatabase(req.body);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// POST /api/settings/reset — wipe every data table, keep schema + admin
router.post('/reset', async (req, res) => {
  try {
    const db = await getDb();

    db.run('PRAGMA foreign_keys = OFF');
    for (const t of WIPE_TABLES) {
      try { db.run(`DELETE FROM ${t}`); } catch { /* table may not exist */ }
      try { db.run(`DELETE FROM sqlite_sequence WHERE name = '${t}'`); } catch {}
    }
    db.run('PRAGMA foreign_keys = ON');

    saveDb();
    console.log('✅ /api/settings/reset: all data wiped');
    res.json({ success: true });
  } catch (err) {
    console.error('reset error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
