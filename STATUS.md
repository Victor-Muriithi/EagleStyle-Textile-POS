# EagleStyle Textile POS — Project Status

## What Is Complete ✅

### Backend (Express + SQLite via sql.js)
- `backend/server.js` — Express on port 5000, all routes, health check
- `backend/database.js` — sql.js init, `DB_PATH` env var support, startup migrations
- `backend/routes/products.js` — CRUD: list, search, get, add, update, delete
- `backend/routes/transactions.js` — create (with stock movement recording + customer_name), list, get by ID
- `backend/routes/reports.js` — summary, sales trend, inventory, top products, sales-by-payment
- `backend/routes/auth.js` — login, list users, create/update/delete users (password SHA-256 hashed)
- `backend/routes/stock-movements.js` — list movements (filterable by product), create manual adjustments
- `database/schema.sql` — products, transactions, transaction_items, **stock_movements**, **users** tables
- `database/seed.sql` — 25 products pre-loaded (INSERT OR IGNORE)
- **Auto-migration**: adds `customer_name` column to existing transactions table on startup
- **Default admin user**: seeded automatically (username: `admin`, password: `admin`)

### Frontend (React + Vite + Tailwind)
- `src/components/LoginView.jsx` — **NEW** login screen with username/password, role badge, default creds hint
- `src/components/Dashboard.jsx` — KPI cards, stock overview, inventory pie, sales trend bar chart, top products
- `src/components/POSView.jsx` — **REDESIGNED**: "New Order" modal to start each sale (optional customer name), empty state, cancel sale, product grid only shown when sale is active
- `src/components/CartPanel.jsx` — **UPDATED**: payment method selector moved here, customer name strip, sale-active gate
- `src/components/ReceiptModal.jsx` — **UPDATED**: no duplicate payment selector (reads from cart totals), shows customer name on receipt, passes `performed_by` to API
- `src/components/InventoryView.jsx` — **UPDATED**: Stock Ledger side panel (slide-in per product), "Adjust Stock" modal with movement type + reason, edit modal no longer lets you change stock directly (directs to Adjust Stock instead)
- `src/components/TransactionHistory.jsx` — search, payment filter, date range filter, expandable rows, receipt reprint
- `src/components/SettingsView.jsx` — business info, tax rate, receipt footer, data export
- `src/components/Header.jsx` — **UPDATED**: shows current user name + role badge, logout button with confirm
- `src/components/Sidebar.jsx` — 5-view navigation, collapsible
- `src/App.jsx` — **UPDATED**: auth gate (shows LoginView if no session), logout handler, passes `currentUser` to views
- `src/utils/api.js` — **UPDATED**: added `getStockMovements`, `createStockMovement`, `login`, `getUsers`, `createUser`, `updateUser`, `deleteUser`

### Auth & Roles
- Session stored in `localStorage` as `pos_user` (id, username, full_name, role)
- Roles: `admin` | `cashier` (enforcement to be defined — infrastructure is in place)
- Default credentials: **username: `admin`, password: `admin`** (change via Settings after first login)

### Stock Ledger (Audit Trail)
- Every sale auto-records a `stock_movements` entry per item (type: `sale`, includes transaction number)
- Manual adjustments via Inventory → Adjust Stock button (types: Stock In, Stock Out, Correction)
- Ledger panel shows: movement type, qty before/after, reason, who did it, timestamp
- Stock quantity field removed from edit modal for existing products — must use Adjust Stock

### Electron Desktop Wrapper
- `public/electron.cjs` — main process
  - **Dev**: loads `http://localhost:3000`, opens DevTools
  - **Production**: starts backend via `utilityProcess.fork()`, waits for health check, loads `dist/index.html` from asar
- `public/preload.cjs` — context bridge (contextIsolation: true)
- `package.json` — electron-builder config for Windows NSIS installer + portable .exe

### Build Config
- Vite proxy: `/api` → `http://localhost:5000` in dev
- `VITE_API_URL=http://localhost:5000/api` baked into production build
- electron-builder files include: `dist/`, `backend/`, `database/schema.sql`, `database/seed.sql`, `node_modules/`
- Output to `release/` directory

---

## What Remains ⬜

### High Priority
- [ ] **User role enforcement** — define what admin vs cashier can see/do (e.g. cashier: POS only; admin: all views)
- [ ] **Change password in Settings** — UI to let current user change their own password
- [ ] **User Management page** — admin panel to create/disable/delete users (backend is ready at `/api/auth/users`)
- [ ] **Test Electron build end-to-end** — run `npm run electron-build-win` and verify the .exe installs and runs correctly

### Medium Priority
- [ ] **Transaction History: date range API filter** — currently filters client-side. Add `/api/transactions?from=&to=` endpoint if needed at scale.
- [ ] **Low stock alert in Dashboard** — "See Details" navigates to Inventory filtered by low stock
- [ ] **Customer name in Transaction History** — show `customer_name` column in the transactions table

### Low Priority
- [ ] **Thermal printer config** — receipt printing uses `window.print()`, thermal printer config not yet implemented
- [ ] **CSV export for transactions** — Settings > Data Export only exports JSON currently
- [ ] **App icon** — custom icon for the .exe/taskbar
- [ ] **Reports-only view** — currently Dashboard handles both analytics and reports

---

## Dev Commands

```bash
npm install                 # Install dependencies
npm run setup-db            # Initialize SQLite database + seed 25 products + create admin user
npm run dev                 # Start backend (5000) + frontend (3000) concurrently
npm run electron-dev        # Full Electron in dev mode (needs npm run dev running too)
npm run build               # Build React app to dist/
npm run electron-build-win  # Build Windows .exe installer to release/
```

## Default Login
| Field    | Value   |
|----------|---------|
| Username | `admin` |
| Password | `admin` |

## Key File Paths

| What | Where |
|------|-------|
| React entry | `src/App.jsx` |
| Login screen | `src/components/LoginView.jsx` |
| Express server | `backend/server.js` |
| Database init | `backend/database.js` |
| Auth routes | `backend/routes/auth.js` |
| Stock ledger routes | `backend/routes/stock-movements.js` |
| Electron main | `public/electron.cjs` |
| Tailwind styles | `src/styles/globals.css` |
| API calls | `src/utils/api.js` |
| DB in dev | `database.db` (project root) |
| DB in production | `%APPDATA%/textile-pos/textile-pos.db` |
