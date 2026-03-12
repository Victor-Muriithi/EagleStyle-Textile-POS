import express from 'express';
import { createHash } from 'crypto';
import { getDb, saveDb } from '../database.js';

const router = express.Router();

function hashPassword(password) {
  return createHash('sha256').update(password).digest('hex');
}

function queryOne(db, sql, params = []) {
  const stmt = db.prepare(sql);
  if (params.length) stmt.bind(params);
  const results = [];
  while (stmt.step()) results.push(stmt.getAsObject());
  stmt.free();
  return results[0] || null;
}

function queryAll(db, sql, params = []) {
  const stmt = db.prepare(sql);
  if (params.length) stmt.bind(params);
  const results = [];
  while (stmt.step()) results.push(stmt.getAsObject());
  stmt.free();
  return results;
}

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const db = await getDb();
    const user = queryOne(db,
      'SELECT * FROM users WHERE username = ? AND is_active = 1',
      [username.toLowerCase().trim()]
    );

    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const hash = hashPassword(password);
    if (hash !== user.password_hash) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    res.json({
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// GET /api/auth/users (admin only — enforced on frontend)
router.get('/users', async (req, res) => {
  try {
    const db = await getDb();
    const users = queryAll(db,
      'SELECT id, username, full_name, role, is_active, created_at FROM users ORDER BY created_at'
    );
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// POST /api/auth/users (admin — create user)
router.post('/users', async (req, res) => {
  try {
    const { username, password, full_name, role } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const db = await getDb();
    const existing = queryOne(db, 'SELECT id FROM users WHERE username = ?', [username.toLowerCase().trim()]);
    if (existing) {
      return res.status(409).json({ error: 'Username already exists' });
    }

    const hash = hashPassword(password);
    db.run(
      'INSERT INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)',
      [username.toLowerCase().trim(), hash, full_name || '', role || 'cashier']
    );
    saveDb();

    const created = queryOne(db, 'SELECT id, username, full_name, role, is_active, created_at FROM users WHERE rowid = last_insert_rowid()');
    res.status(201).json(created);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// PUT /api/auth/users/:id (admin — edit user)
router.put('/users/:id', async (req, res) => {
  try {
    const { full_name, role, is_active, password } = req.body;
    const db = await getDb();
    const user = queryOne(db, 'SELECT * FROM users WHERE id = ?', [Number(req.params.id)]);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (password) {
      const hash = hashPassword(password);
      db.run('UPDATE users SET password_hash = ? WHERE id = ?', [hash, Number(req.params.id)]);
    }

    db.run(
      'UPDATE users SET full_name = ?, role = ?, is_active = ? WHERE id = ?',
      [
        full_name ?? user.full_name,
        role ?? user.role,
        is_active !== undefined ? (is_active ? 1 : 0) : user.is_active,
        Number(req.params.id),
      ]
    );
    saveDb();

    const updated = queryOne(db,
      'SELECT id, username, full_name, role, is_active, created_at FROM users WHERE id = ?',
      [Number(req.params.id)]
    );
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// DELETE /api/auth/users/:id (admin)
router.delete('/users/:id', async (req, res) => {
  try {
    const db = await getDb();
    // Don't delete the last admin
    const admins = queryAll(db, "SELECT id FROM users WHERE role = 'admin' AND is_active = 1");
    const target = queryOne(db, 'SELECT * FROM users WHERE id = ?', [Number(req.params.id)]);
    if (!target) return res.status(404).json({ error: 'User not found' });
    if (target.role === 'admin' && admins.length <= 1) {
      return res.status(400).json({ error: 'Cannot delete the last admin account' });
    }
    db.run('DELETE FROM users WHERE id = ?', [Number(req.params.id)]);
    saveDb();
    res.json({ message: 'User deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

export default router;
