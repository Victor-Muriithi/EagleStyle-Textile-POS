import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import initSqlJs from 'sql.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'database.db');
const SCHEMA_PATH = path.join(__dirname, '..', 'database', 'schema.sql');
const SEED_PATH = path.join(__dirname, '..', 'database', 'seed.sql');

let SQL = null;
let db = null;

export async function getDb() {
  if (db) return db;

  if (!SQL) {
    SQL = await initSqlJs();
  }

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run('PRAGMA foreign_keys = ON');
  return db;
}

export function saveDb() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
}

function runMigrations(database) {
  // Add customer_name to transactions if missing (safe migration)
  try {
    database.run('ALTER TABLE transactions ADD COLUMN customer_name TEXT');
    console.log('✅ Migration: added customer_name to transactions');
  } catch {
    // Column already exists — ignore
  }

  // Create customers table if missing
  try {
    database.run(`
      CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Migration: customers table ready');
  } catch (err) {
    console.error('Migration error (customers):', err.message);
  }

  // Add customer_id FK to transactions if missing
  try {
    database.run('ALTER TABLE transactions ADD COLUMN customer_id INTEGER REFERENCES customers(id)');
    console.log('✅ Migration: added customer_id to transactions');
  } catch {
    // Column already exists — ignore
  }

  // Add unit to products
  try {
    database.run("ALTER TABLE products ADD COLUMN unit TEXT DEFAULT 'pcs'");
    console.log('✅ Migration: added unit to products');
  } catch {
    // Column already exists — ignore
  }

  // Add size to products
  try {
    database.run("ALTER TABLE products ADD COLUMN size TEXT");
    console.log('✅ Migration: added size to products');
  } catch {
    // Column already exists — ignore
  }

  // Add payment_reference to transactions
  try {
    database.run('ALTER TABLE transactions ADD COLUMN payment_reference TEXT');
    console.log('✅ Migration: added payment_reference to transactions');
  } catch {
    // Column already exists — ignore
  }

  // Seed default admin user if no users exist
  const userCount = database.exec('SELECT COUNT(*) as c FROM users');
  const count = userCount[0]?.values[0]?.[0] || 0;
  if (count === 0) {
    // SHA-256 of "admin" — change via Settings after first login
    const adminHash = '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918';
    database.run(
      `INSERT OR IGNORE INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)`,
      ['admin', adminHash, 'Administrator', 'admin']
    );
    console.log('✅ Default admin user created (username: admin, password: admin)');
  }
}

export async function initializeDatabase() {
  const database = await getDb();

  // Run schema
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
  database.run(schema);
  console.log('✅ Database schema created successfully');

  // Run migrations
  runMigrations(database);

  // Run seed data
  const seed = fs.readFileSync(SEED_PATH, 'utf8');
  database.run(seed);
  console.log('✅ Seed data loaded (25 products)');

  // Save to disk
  saveDb();

  // Verify
  const result = database.exec('SELECT COUNT(*) as count FROM products');
  const count = result[0]?.values[0]?.[0] || 0;
  console.log(`📦 Products in database: ${count}`);

  console.log('✅ Database initialization complete');
}

// Run migrations on every server start (idempotent)
export async function runStartupMigrations() {
  const database = await getDb();
  runMigrations(database);
  saveDb();
}

// Run if called directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  initializeDatabase().catch(console.error);
}
