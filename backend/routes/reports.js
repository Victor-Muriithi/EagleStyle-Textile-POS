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
    const lowStock = queryOne(db, 'SELECT COUNT(*) as count FROM products WHERE stock_quantity > 0 AND stock_quantity <= 10');
    const outOfStock = queryOne(db, 'SELECT COUNT(*) as count FROM products WHERE stock_quantity <= 0');
    const totalInventoryValue = queryOne(db, 'SELECT COALESCE(SUM(price * stock_quantity), 0) as value FROM products');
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
      `SELECT category, COUNT(*) as product_count,
              COALESCE(SUM(stock_quantity), 0) as total_stock,
              COALESCE(SUM(price * stock_quantity), 0) as total_value
       FROM products GROUP BY category ORDER BY total_value DESC`
    );
    const low_stock = queryAll(db,
      `SELECT * FROM products WHERE stock_quantity > 0 AND stock_quantity <= 10 ORDER BY stock_quantity ASC`
    );
    const out_of_stock = queryAll(db,
      `SELECT * FROM products WHERE stock_quantity <= 0 ORDER BY name`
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
      `SELECT p.name, p.color, p.category,
              COALESCE(SUM(ti.quantity), 0) as total_sold,
              COALESCE(SUM(ti.line_total), 0) as total_revenue
       FROM products p
       LEFT JOIN transaction_items ti ON p.id = ti.product_id
       GROUP BY p.id
       ORDER BY total_sold DESC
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

export default router;
