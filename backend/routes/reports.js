import express from 'express';
import { getDb } from '../database.js';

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

// GET /api/reports/summary
router.get('/summary', async (req, res) => {
  try {
    const db = await getDb();
    const today = new Date().toISOString().slice(0, 10);

    const todaySales = queryOne(db,
      `SELECT COUNT(*) as transaction_count, COALESCE(SUM(total), 0) as total_sales
       FROM transactions WHERE DATE(transaction_date) = ? AND status = 'completed'`,
      [today]
    );
    const totalProducts = queryOne(db, 'SELECT COUNT(*) as count FROM products');
    // Low stock: variants with 0 < stock <= 10 belonging to non-material products
    const lowStock = queryOne(db,
      `SELECT COUNT(*) as count FROM variants v
       JOIN products p ON v.product_id = p.id
       WHERE p.is_material = 0 AND v.stock_quantity > 0 AND v.stock_quantity <= 10`
    );
    // Out of stock: non-material products where ALL variants have stock <= 0
    const outOfStock = queryOne(db,
      `SELECT COUNT(*) as count FROM products p
       WHERE p.is_material = 0
         AND NOT EXISTS (SELECT 1 FROM variants v WHERE v.product_id = p.id AND v.stock_quantity > 0)`
    );
    // Inventory value from variants (non-material)
    const totalInventoryValue = queryOne(db,
      `SELECT COALESCE(SUM(v.price * v.stock_quantity), 0) as value
       FROM variants v JOIN products p ON v.product_id = p.id WHERE p.is_material = 0`
    );
    const allTimeSales = queryOne(db, `SELECT COALESCE(SUM(total), 0) as total FROM transactions WHERE status = 'completed'`);

    res.json({
      today_sales: todaySales?.total_sales || 0,
      today_transactions: todaySales?.transaction_count || 0,
      total_products: totalProducts?.count || 0,
      low_stock_count: lowStock?.count || 0,
      out_of_stock_count: outOfStock?.count || 0,
      inventory_value: totalInventoryValue?.value || 0,
      all_time_sales: allTimeSales?.total || 0
    });
  } catch (error) {
    console.error('Error fetching summary:', error);
    res.status(500).json({ error: 'Failed to fetch summary' });
  }
});

// GET /api/reports/sales-trend
router.get('/sales-trend', async (req, res) => {
  try {
    const db = await getDb();
    const trends = queryAll(db,
      `SELECT strftime('%Y-%m', transaction_date) as month,
              COUNT(*) as transaction_count,
              COALESCE(SUM(total), 0) as total_sales
       FROM transactions
       WHERE status = 'completed'
       GROUP BY strftime('%Y-%m', transaction_date)
       ORDER BY month DESC
       LIMIT 12`
    );
    res.json(trends.reverse());
  } catch (error) {
    console.error('Error fetching sales trend:', error);
    res.status(500).json({ error: 'Failed to fetch sales trend' });
  }
});

// GET /api/reports/inventory
router.get('/inventory', async (req, res) => {
  try {
    const db = await getDb();
    const inventory = queryAll(db,
      `SELECT
         CASE WHEN p.is_material = 1 THEN 'Materials' ELSE 'Items' END as category,
         COUNT(DISTINCT p.id) as product_count,
         COALESCE(SUM(v.stock_quantity), 0) as total_stock,
         COALESCE(SUM(v.price * v.stock_quantity), 0) as total_value
       FROM products p
       LEFT JOIN variants v ON v.product_id = p.id
       GROUP BY p.is_material
       ORDER BY total_value DESC`
    );
    const low_stock = queryAll(db,
      `SELECT p.name, v.color, v.size, v.stock_quantity, v.unit
       FROM variants v JOIN products p ON v.product_id = p.id
       WHERE p.is_material = 0 AND v.stock_quantity > 0 AND v.stock_quantity <= 10
       ORDER BY v.stock_quantity ASC LIMIT 20`
    );
    const out_of_stock = queryAll(db,
      `SELECT p.name, v.color, v.size, v.stock_quantity, v.unit
       FROM variants v JOIN products p ON v.product_id = p.id
       WHERE p.is_material = 0 AND v.stock_quantity <= 0
       ORDER BY p.name LIMIT 20`
    );
    res.json({ inventory, low_stock, out_of_stock });
  } catch (error) {
    console.error('Error fetching inventory:', error);
    res.status(500).json({ error: 'Failed to fetch inventory' });
  }
});

// GET /api/reports/top-products
router.get('/top-products', async (req, res) => {
  try {
    const db = await getDb();
    const topProducts = queryAll(db,
      `SELECT
         COALESCE(ti.product_name, p.name) as name,
         COALESCE(p.is_material, 0) as is_material,
         COALESCE(SUM(ti.quantity), 0) as total_sold,
         COALESCE(SUM(ti.line_total), 0) as total_revenue
       FROM transaction_items ti
       LEFT JOIN products p ON ti.product_id = p.id
       JOIN transactions t ON ti.transaction_id = t.id
       WHERE t.status = 'completed'
       GROUP BY ti.product_id
       ORDER BY total_revenue DESC
       LIMIT 10`
    );
    res.json(topProducts);
  } catch (error) {
    console.error('Error fetching top products:', error);
    res.status(500).json({ error: 'Failed to fetch top products' });
  }
});

// GET /api/reports/sales-by-payment
router.get('/sales-by-payment', async (req, res) => {
  try {
    const db = await getDb();
    const data = queryAll(db,
      `SELECT payment_method, COUNT(*) as count, COALESCE(SUM(total), 0) as total
       FROM transactions WHERE status = 'completed'
       GROUP BY payment_method`
    );
    res.json(data);
  } catch (error) {
    console.error('Error fetching sales by payment:', error);
    res.status(500).json({ error: 'Failed to fetch sales by payment' });
  }
});

// GET /api/reports/material-stats — meters sold + lot summary per material type
router.get('/material-stats', async (req, res) => {
  try {
    const db = await getDb();
    const month = req.query.month || new Date().toISOString().slice(0, 7); // YYYY-MM

    // Meters sold per product this month (via transaction_items with lot_id)
    const metersSold = queryAll(db,
      `SELECT p.name as product_name, p.id as product_id,
              COALESCE(SUM(ti.quantity), 0) as meters_sold,
              COALESCE(SUM(ti.line_total), 0) as revenue
       FROM products p
       LEFT JOIN transaction_items ti ON ti.product_id = p.id
         AND strftime('%Y-%m', (SELECT transaction_date FROM transactions WHERE id = ti.transaction_id)) = ?
       WHERE p.is_material = 1
       GROUP BY p.id
       ORDER BY p.name`,
      [month]
    );

    // Active lots summary per product
    const activeLots = queryAll(db,
      `SELECT product_id,
              COUNT(*) as lot_count,
              COALESCE(SUM(remaining_meters), 0) as total_remaining,
              location
       FROM material_lots
       WHERE status = 'active'
       GROUP BY product_id, location`
    );

    // Depleted lots this month
    const depleted = queryAll(db,
      `SELECT p.name as product_name, COUNT(*) as depleted_count
       FROM material_lots ml
       JOIN products p ON ml.product_id = p.id
       WHERE ml.status = 'depleted'
         AND strftime('%Y-%m', ml.created_at) = ?
       GROUP BY ml.product_id`,
      [month]
    );

    res.json({ meters_sold: metersSold, active_lots: activeLots, depleted_this_month: depleted, month });
  } catch (error) {
    console.error('Error fetching material stats:', error);
    res.status(500).json({ error: 'Failed to fetch material stats' });
  }
});

// GET /api/reports/daily
router.get('/daily', async (req, res) => {
  try {
    const db = await getDb();
    const date = req.query.date || new Date().toISOString().slice(0, 10); // YYYY-MM-DD

    const summary = queryOne(db,
      `SELECT COUNT(*) as transaction_count,
              COALESCE(SUM(subtotal), 0) as subtotal,
              COALESCE(SUM(tax_amount), 0) as tax_amount,
              COALESCE(SUM(total), 0) as total
       FROM transactions
       WHERE strftime('%Y-%m-%d', transaction_date) = ? AND status = 'completed'`,
      [date]
    );

    const byPayment = queryAll(db,
      `SELECT payment_method,
              COUNT(*) as count,
              COALESCE(SUM(total), 0) as total
       FROM transactions
       WHERE strftime('%Y-%m-%d', transaction_date) = ? AND status = 'completed'
       GROUP BY payment_method`,
      [date]
    );

    const topItems = queryAll(db,
      `SELECT
         COALESCE(ti.product_name, p.name) as product_name,
         COALESCE(ti.color, '') as color,
         COALESCE(p.is_material, 0) as is_material,
         CASE WHEN COALESCE(p.is_material, 0) = 1 THEN 'm' ELSE 'pcs' END as unit,
         COALESCE(SUM(ti.quantity), 0) as total_qty,
         COALESCE(SUM(ti.line_total), 0) as total_revenue
       FROM transaction_items ti
       JOIN transactions t ON ti.transaction_id = t.id
       LEFT JOIN products p ON ti.product_id = p.id
       WHERE strftime('%Y-%m-%d', t.transaction_date) = ? AND t.status = 'completed'
       GROUP BY ti.product_id, COALESCE(ti.color, '')
       ORDER BY total_revenue DESC
       LIMIT 10`,
      [date]
    );

    const transactions = queryAll(db,
      `SELECT id, transaction_number, total, customer_name, payment_method, transaction_date
       FROM transactions
       WHERE strftime('%Y-%m-%d', transaction_date) = ? AND status = 'completed'
       ORDER BY transaction_date ASC`,
      [date]
    );

    res.json({
      date,
      transaction_count: summary?.transaction_count || 0,
      subtotal: summary?.subtotal || 0,
      tax_amount: summary?.tax_amount || 0,
      total: summary?.total || 0,
      by_payment: byPayment,
      top_items: topItems,
      transactions
    });
  } catch (error) {
    console.error('Error fetching daily report:', error);
    res.status(500).json({ error: 'Failed to fetch daily report' });
  }
});

// GET /api/reports/monthly
router.get('/monthly', async (req, res) => {
  try {
    const db = await getDb();
    const month = req.query.month || new Date().toISOString().slice(0, 7); // YYYY-MM

    const summary = queryOne(db,
      `SELECT COUNT(*) as transaction_count,
              COALESCE(SUM(subtotal), 0) as subtotal,
              COALESCE(SUM(tax_amount), 0) as tax_amount,
              COALESCE(SUM(total), 0) as total
       FROM transactions
       WHERE strftime('%Y-%m', transaction_date) = ? AND status = 'completed'`,
      [month]
    );

    const byPayment = queryAll(db,
      `SELECT payment_method,
              COUNT(*) as count,
              COALESCE(SUM(total), 0) as total
       FROM transactions
       WHERE strftime('%Y-%m', transaction_date) = ? AND status = 'completed'
       GROUP BY payment_method`,
      [month]
    );

    const topItems = queryAll(db,
      `SELECT
         COALESCE(ti.product_name, p.name) as product_name,
         COALESCE(ti.color, '') as color,
         COALESCE(p.is_material, 0) as is_material,
         CASE WHEN COALESCE(p.is_material, 0) = 1 THEN 'm' ELSE 'pcs' END as unit,
         COALESCE(SUM(ti.quantity), 0) as total_qty,
         COALESCE(SUM(ti.line_total), 0) as total_revenue
       FROM transaction_items ti
       JOIN transactions t ON ti.transaction_id = t.id
       LEFT JOIN products p ON ti.product_id = p.id
       WHERE strftime('%Y-%m', t.transaction_date) = ? AND t.status = 'completed'
       GROUP BY ti.product_id, COALESCE(ti.color, '')
       ORDER BY total_revenue DESC
       LIMIT 10`,
      [month]
    );

    const transactions = queryAll(db,
      `SELECT id, transaction_number, total, customer_name, payment_method, transaction_date
       FROM transactions
       WHERE strftime('%Y-%m', transaction_date) = ? AND status = 'completed'
       ORDER BY transaction_date ASC`,
      [month]
    );

    const dailyTotals = queryAll(db,
      `SELECT strftime('%Y-%m-%d', transaction_date) as date,
              COUNT(*) as transaction_count,
              COALESCE(SUM(total), 0) as total
       FROM transactions
       WHERE strftime('%Y-%m', transaction_date) = ? AND status = 'completed'
       GROUP BY strftime('%Y-%m-%d', transaction_date)
       ORDER BY date ASC`,
      [month]
    );

    res.json({
      month,
      transaction_count: summary?.transaction_count || 0,
      subtotal: summary?.subtotal || 0,
      tax_amount: summary?.tax_amount || 0,
      total: summary?.total || 0,
      by_payment: byPayment,
      top_items: topItems,
      transactions,
      daily_totals: dailyTotals
    });
  } catch (error) {
    console.error('Error fetching monthly report:', error);
    res.status(500).json({ error: 'Failed to fetch monthly report' });
  }
});

// GET /api/reports/stock-activity — unified ledger: additions + sales + adjustments
router.get('/stock-activity', async (req, res) => {
  try {
    const db = await getDb();
    const { product_id, color, from, to, limit: lim = 500 } = req.query;

    const dateFilter = (col) => {
      const parts = [];
      if (from) parts.push(`DATE(${col}) >= '${from}'`);
      if (to)   parts.push(`DATE(${col}) <= '${to}'`);
      return parts.length ? 'AND ' + parts.join(' AND ') : '';
    };
    const pidFilter = (col) => product_id ? `AND ${col} = ${Number(product_id)}` : '';
    const colorFilter = (col) => color ? `AND ${col} = '${color.replace(/'/g,"''")}'` : '';

    // 1. Stock additions (piece goods and material lots)
    const additions = queryAll(db, `
      SELECT
        'in' as event_type,
        sa.addition_date as event_date,
        COALESCE(p.name, sa.product_name) as product_name,
        sa.color,
        sa.size,
        sa.quantity as qty,
        sa.unit,
        sa.converted_meters,
        sa.notes,
        NULL as transaction_number
      FROM stock_additions sa
      LEFT JOIN products p ON sa.product_id = p.id
      WHERE 1=1
        ${pidFilter('sa.product_id')}
        ${colorFilter('sa.color')}
        ${dateFilter('sa.addition_date')}
      ORDER BY sa.addition_date DESC
    `);

    // 2. Sales (transaction_items joined with transactions)
    const sales = queryAll(db, `
      SELECT
        'out' as event_type,
        DATE(t.transaction_date) as event_date,
        COALESCE(ti.product_name, p.name) as product_name,
        ti.color,
        ti.size,
        -ti.quantity as qty,
        CASE ti.sale_mode WHEN 'meters' THEN 'm' ELSE COALESCE(p.unit,'pcs') END as unit,
        NULL as converted_meters,
        t.transaction_number as notes,
        t.transaction_number
      FROM transaction_items ti
      JOIN transactions t ON ti.transaction_id = t.id
      LEFT JOIN products p ON ti.product_id = p.id
      WHERE 1=1
        ${pidFilter('ti.product_id')}
        ${colorFilter('ti.color')}
        ${dateFilter('t.transaction_date')}
      ORDER BY t.transaction_date DESC
    `);

    // 3. Manual stock adjustments (non-sale stock_movements)
    const adjustments = queryAll(db, `
      SELECT
        CASE sm.movement_type
          WHEN 'adjustment_add'    THEN 'in'
          WHEN 'adjustment_remove' THEN 'out'
          ELSE sm.movement_type
        END as event_type,
        DATE(sm.created_at) as event_date,
        COALESCE(p.name, sm.product_name) as product_name,
        sm.color,
        NULL as size,
        sm.quantity_change as qty,
        sm.unit,
        NULL as converted_meters,
        sm.reason as notes,
        NULL as transaction_number
      FROM stock_movements sm
      LEFT JOIN products p ON sm.product_id = p.id
      WHERE sm.movement_type NOT IN ('sale','initial')
        ${pidFilter('sm.product_id')}
        ${colorFilter('sm.color')}
        ${dateFilter('sm.created_at')}
      ORDER BY sm.created_at DESC
    `);

    // Merge and sort by date descending
    const all = [...additions, ...sales, ...adjustments].sort((a, b) => {
      const da = new Date(a.event_date || 0).getTime();
      const db2 = new Date(b.event_date || 0).getTime();
      return db2 - da;
    }).slice(0, Number(lim));

    res.json(all);
  } catch (err) {
    console.error('stock-activity error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;

