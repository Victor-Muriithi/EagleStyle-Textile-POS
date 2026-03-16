import express from 'express';
import { getDb, saveDb } from '../database.js';

const router = express.Router();

// Helper: run a SELECT query and return array of objects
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

// GET /api/products - List all products
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const products = queryAll(db, 'SELECT * FROM products ORDER BY category, name');
    res.json(products);
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// GET /api/products/search?q=term - Search products
router.get('/search', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.status(400).json({ error: 'Search query required' });
    const db = await getDb();
    const like = `%${q}%`;
    const products = queryAll(db,
      `SELECT * FROM products 
       WHERE name LIKE ? OR sku LIKE ? OR color LIKE ? OR category LIKE ?
       ORDER BY category, name`,
      [like, like, like, like]
    );
    res.json(products);
  } catch (error) {
    console.error('Error searching products:', error);
    res.status(500).json({ error: 'Failed to search products' });
  }
});

// GET /api/products/:id - Get product details
router.get('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const product = queryOne(db, 'SELECT * FROM products WHERE id = ?', [Number(req.params.id)]);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (error) {
    console.error('Error fetching product:', error);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// POST /api/products - Add product
router.post('/', async (req, res) => {
  try {
    const { name, sku, category, subcategory, color, size, price, stock_quantity, unit } = req.body;
    if (!name || price === undefined) return res.status(400).json({ error: 'Name and price are required' });
    const db = await getDb();
    db.run(
      `INSERT INTO products (name, sku, category, subcategory, color, size, price, stock_quantity, unit)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, sku, category, subcategory, color, size || null, price, stock_quantity || 0, unit || 'pcs']
    );
    saveDb();
    const product = queryOne(db, 'SELECT * FROM products WHERE rowid = last_insert_rowid()');
    res.status(201).json(product);
  } catch (error) {
    console.error('Error creating product:', error);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// PUT /api/products/:id - Update product
router.put('/:id', async (req, res) => {
  try {
    const { name, sku, category, subcategory, color, size, price, stock_quantity, unit } = req.body;
    const db = await getDb();
    db.run(
      `UPDATE products SET name = ?, sku = ?, category = ?, subcategory = ?,
       color = ?, size = ?, price = ?, stock_quantity = ?, unit = ? WHERE id = ?`,
      [name, sku, category, subcategory, color, size || null, price, stock_quantity, unit || 'pcs', Number(req.params.id)]
    );
    saveDb();
    const product = queryOne(db, 'SELECT * FROM products WHERE id = ?', [Number(req.params.id)]);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (error) {
    console.error('Error updating product:', error);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// DELETE /api/products/:id - Delete product
router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const existing = queryOne(db, 'SELECT * FROM products WHERE id = ?', [Number(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Product not found' });
    db.run('DELETE FROM products WHERE id = ?', [Number(req.params.id)]);
    saveDb();
    res.json({ message: 'Product deleted' });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

export default router;
