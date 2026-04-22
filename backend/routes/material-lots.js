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

// GET /api/material-lots
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const { product_id, color, location, status } = req.query;
    const where = ['1=1'];
    const params = [];
    if (product_id) { where.push('ml.product_id = ?'); params.push(Number(product_id)); }
    if (color)      { where.push('ml.color = ?');      params.push(color); }
    if (location)   { where.push('ml.location = ?');   params.push(location); }
    if (status)     { where.push('ml.status = ?');     params.push(status); }

    const lots = queryAll(db,
      `SELECT ml.*, p.name as product_name, p.category
       FROM material_lots ml
       JOIN products p ON ml.product_id = p.id
       WHERE ${where.join(' AND ')}
       ORDER BY p.name, ml.location, ml.remaining_meters ASC`,
      params
    );
    res.json(lots);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/material-lots/colors?product_id=X — available colors with total remaining meters
router.get('/colors', async (req, res) => {
  try {
    const { product_id } = req.query;
    if (!product_id) return res.status(400).json({ error: 'product_id required' });
    const db = await getDb();
    const colors = queryAll(db,
      `SELECT color, SUM(remaining_meters) as total_remaining
       FROM material_lots
       WHERE product_id = ? AND status = 'active'
       GROUP BY color
       HAVING total_remaining > 0
       ORDER BY color ASC`,
      [Number(product_id)]
    );
    res.json(colors);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/material-lots/:id
router.get('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const lot = queryOne(db,
      `SELECT ml.*, p.name as product_name
       FROM material_lots ml JOIN products p ON ml.product_id = p.id
       WHERE ml.id = ?`,
      [Number(req.params.id)]
    );
    if (!lot) return res.status(404).json({ error: 'Lot not found' });
    res.json(lot);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/material-lots — receive a new lot into warehouse or shop
router.post('/', async (req, res) => {
  try {
    const { product_id, color, color_code, length_meters, price_per_meter, location, notes, kg_weight, lot_date } = req.body;
    if (!product_id || !color || !length_meters) {
      return res.status(400).json({ error: 'product_id, color, and length_meters required' });
    }
    const len  = Number(length_meters);
    const price = price_per_meter !== undefined ? Number(price_per_meter) : 0;
    const kg    = kg_weight ? Number(kg_weight) : null;
    if (len <= 0) return res.status(400).json({ error: 'length_meters must be > 0' });

    const db = await getDb();
    const product = queryOne(db, 'SELECT * FROM products WHERE id = ?', [Number(product_id)]);

    if (lot_date) {
      db.run(
        `INSERT INTO material_lots
           (product_id, color, color_code, length_meters, remaining_meters, price_per_meter, location, status, notes, kg_weight, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
        [Number(product_id), color.trim(), color_code?.trim() || null, len, len, price, location || 'shop', notes || null, kg, lot_date]
      );
    } else {
      db.run(
        `INSERT INTO material_lots
           (product_id, color, color_code, length_meters, remaining_meters, price_per_meter, location, status, notes, kg_weight)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
        [Number(product_id), color.trim(), color_code?.trim() || null, len, len, price, location || 'shop', notes || null, kg]
      );
    }

    const lotIdRes = db.exec('SELECT last_insert_rowid()');
    const lotId = lotIdRes[0]?.values[0]?.[0];

    const lot = queryOne(db,
      `SELECT ml.*, p.name as product_name
       FROM material_lots ml JOIN products p ON ml.product_id = p.id
       WHERE ml.id = ?`, [lotId]
    );

    // Auto-create stock_addition record
    const isFleece = product?.name?.toLowerCase().includes('fleece material');
    const addDate = lot_date ? lot_date.slice(0, 10) : new Date().toISOString().slice(0, 10);
    try {
      db.run(
        `INSERT INTO stock_additions
           (product_id, material_lot_id, product_name, color, quantity, unit, converted_meters, addition_date, added_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'admin')`,
        [
          Number(product_id), lotId, product?.name || null, color.trim(),
          isFleece && kg ? kg : len,
          isFleece && kg ? 'kg' : 'm',
          isFleece && kg ? len : null,
          addDate,
        ]
      );
    } catch { /* stock_additions table may not exist yet — safe to skip */ }

    saveDb();
    res.status(201).json(lot);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/material-lots/deduct — FIFO removal (damage/loss/correction)
router.post('/deduct', async (req, res) => {
  try {
    const { product_id, color, meters, reason } = req.body;
    if (!product_id || !color || !meters || Number(meters) <= 0) {
      return res.status(400).json({ error: 'product_id, color, and meters > 0 required' });
    }
    const db = await getDb();
    let remaining = Number(meters);
    const lots = queryAll(db,
      `SELECT * FROM material_lots
       WHERE product_id = ? AND color = ? AND status = 'active' AND remaining_meters > 0
       ORDER BY id ASC`,
      [Number(product_id), color]
    );
    if (lots.length === 0) return res.status(400).json({ error: 'No active lots found for this color' });

    const totalAvailable = lots.reduce((s, l) => s + l.remaining_meters, 0);
    if (remaining > totalAvailable) {
      return res.status(400).json({ error: `Only ${totalAvailable.toFixed(1)}m available` });
    }

    for (const lot of lots) {
      if (remaining <= 0) break;
      const take = Math.min(lot.remaining_meters, remaining);
      const newRemaining = lot.remaining_meters - take;
      db.run(
        `UPDATE material_lots SET remaining_meters = ?, status = ? WHERE id = ?`,
        [newRemaining, newRemaining <= 0 ? 'depleted' : 'active', lot.id]
      );
      remaining -= take;
    }
    saveDb();
    res.json({ message: `${meters}m deducted (${reason || 'manual adjustment'})` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/material-lots/:id — update price or notes (admin correction)
router.patch('/:id', async (req, res) => {
  try {
    const { price_per_meter, notes, status } = req.body;
    const db = await getDb();
    const lot = queryOne(db, 'SELECT * FROM material_lots WHERE id = ?', [Number(req.params.id)]);
    if (!lot) return res.status(404).json({ error: 'Lot not found' });
    db.run(
      `UPDATE material_lots SET
         price_per_meter = COALESCE(?, price_per_meter),
         notes           = COALESCE(?, notes),
         status          = COALESCE(?, status)
       WHERE id = ?`,
      [
        price_per_meter !== undefined ? Number(price_per_meter) : null,
        notes   !== undefined ? notes   : null,
        status  !== undefined ? status  : null,
        Number(req.params.id),
      ]
    );
    saveDb();
    res.json(queryOne(db, 'SELECT * FROM material_lots WHERE id = ?', [Number(req.params.id)]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
