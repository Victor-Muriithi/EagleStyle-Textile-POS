import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { initializeDatabase, runStartupMigrations } from './database.js';
import productsRouter from './routes/products.js';
import transactionsRouter from './routes/transactions.js';
import reportsRouter from './routes/reports.js';
import authRouter from './routes/auth.js';
import stockMovementsRouter from './routes/stock-movements.js';
import customersRouter from './routes/customers.js';
import materialLotsRouter from './routes/material-lots.js';
import pieceStockRouter from './routes/piece-stock.js';
import stockTransfersRouter from './routes/stock-transfers.js';
import variantsRouter from './routes/variants.js';
import stockAdditionsRouter from './routes/stock-additions.js';
import settingsRouter from './routes/settings.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8765;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// API Routes
app.use('/api/products', productsRouter);
app.use('/api/transactions', transactionsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/auth', authRouter);
app.use('/api/stock-movements', stockMovementsRouter);
app.use('/api/customers', customersRouter);
app.use('/api/material-lots', materialLotsRouter);
app.use('/api/piece-stock', pieceStockRouter);
app.use('/api/stock-transfers', stockTransfersRouter);
app.use('/api/variants', variantsRouter);
app.use('/api/stock-additions', stockAdditionsRouter);
app.use('/api/settings', settingsRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve static files in production.
// In packaged Electron app RESOURCES_PATH is injected; dist/ lives inside app.asar
// which Electron's ASAR patching makes readable via a plain path join.
const distPath = process.env.RESOURCES_PATH
  ? path.join(process.env.RESOURCES_PATH, 'app.asar', 'dist')
  : path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));
app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

// Initialize database and start server
async function start() {
  // Listen immediately so the health check responds without waiting for DB init
  app.listen(PORT, () => {
    console.log(`🚀 Textile POS Backend running on http://localhost:${PORT}`);
    console.log(`📡 API available at http://localhost:${PORT}/api`);
  });

  try {
    await initializeDatabase();
    await runStartupMigrations();
  } catch (err) {
    console.error('Database initialization error:', err.message);
  }
}

start();
