# EagleStyle Textile POS — Project Status

## What Is Complete ✅

### Backend (Express + SQLite via sql.js)
- `backend/server.js` — Express on port 5000, all routes, health check
- `backend/database.js` — sql.js init, `DB_PATH` env var support, startup migrations
- `backend/routes/products.js` — CRUD with `unit` field (meters/pcs/rolls/spools/etc.)
- `backend/routes/transactions.js` — create (with stock movement, customer_name, `status`, `payment_reference`, frontend totals), list, get by ID, PATCH to update status/ref
- `backend/routes/reports.js` — summary, sales trend, inventory, top products, sales-by-payment
- `backend/routes/auth.js` — login, list/create/update/delete users (SHA-256 hashed passwords)
- `backend/routes/stock-movements.js` — list all or by product, create manual adjustments
- `backend/routes/customers.js` — full CRUD
- `database/schema.sql` — products, transactions, transaction_items, stock_movements, users, customers tables
- `database/seed.sql` — 25 products pre-loaded
- **Auto-migrations**: `customer_name`, `customer_id`, `unit` (products), `payment_reference` (transactions)
- **Default admin**: seeded on startup (username: `admin`, password: `admin`)

### Frontend (React + Vite + Tailwind)
- `src/components/LoginView.jsx` — login screen with role badge
- `src/components/Dashboard.jsx` — KPI cards, stock overview, inventory pie, sales trend, top products
- `src/components/POSView.jsx` — **REDESIGNED (session 4)**:
  - Customer searchable dropdown at top (optional, searches existing customers)
  - "Add Item" button → modal with searchable product dropdown (name/SKU/color/category), quantity input (unit-aware), overstock warning
  - Items displayed in a **table grouped by category** (Product / Color / Qty / Unit / Price / Total)
  - Quantity editable inline in table
  - VAT toggle + totals bar at bottom
  - "Complete Sale" → payment modal (method + reference number + Paid/Pending toggle)
  - Pending transactions saved with `status: 'pending'` — visible in Transaction History
  - Receipt modal shows pending badge + payment reference if applicable
- `src/components/CartPanel.jsx` — quantity input now editable (type directly), +/- still works
- `src/components/ReceiptModal.jsx` — **UPDATED**: accepts pre-created `transaction` prop, shows paid/pending badge, payment reference
- `src/components/InventoryView.jsx` — **UPDATED (session 4)**:
  - **Tab 1 — Products**: search, category filter, table with Unit column, admin-only Adjust Stock button, Stock Ledger side panel
  - **Tab 2 — Stock Management**: all movements table (type / product / qty change / before→after / reason / by), type filter, product search, admin-only "New Adjustment" button with product dropdown
  - Add/Edit product modal now includes Unit dropdown (pcs/m/rolls/spools/kg/yards)
  - Price label fixed from ₹ to Ksh
- `src/components/TransactionHistory.jsx` — search, payment + status filter, date range filter, expandable rows, receipt reprint, customer name column, payment reference display, status badge (paid/pending), "Mark Paid" button on pending rows
- `src/components/CustomersView.jsx` — full CRUD
- `src/components/HRView.jsx` — **NEW (session 4)**: admin-only, lists all employees, add/edit/deactivate/delete users, role management (admin/cashier)
- `src/components/SettingsView.jsx` — business info, tax rate, receipt footer, data export
- `src/components/Header.jsx` — user name + role badge + logout
- `src/components/Sidebar.jsx` — **UPDATED**: HR nav item visible to admin only
- `src/App.jsx` — **UPDATED**: HR view added, admin guard on HR route
- `src/utils/api.js` — **UPDATED**: `updateTransaction` added
- `src/utils/formatter.js` — Ksh currency, en-KE dates

### Auth & Roles
- Session in `localStorage` as `pos_user`
- Roles: `admin` | `cashier`
- **Admin-only features**: Adjust Stock buttons, Stock Management "New Adjustment", HR page
- Default credentials: **username: `admin`, password: `admin`**

### Stock / Inventory
- Units per product: `pcs`, `m` (meters), `rolls`, `spools`, `kg`, `yards`
- Fleece/fabric products sold by meters — unit shown in cart and on receipts
- Every sale auto-records stock_movements (type: `sale`)
- Manual adjustments in Inventory → Adjust Stock (admin only)
- Stock Management tab: full audit trail with reasons and who performed each action
- Stock altering (Adjust Stock) restricted to admin role

### Transactions / Sales
- Pending transactions: saved with `status: 'pending'` — stock still deducted
- Completed transactions: `status: 'completed'`
- `payment_reference` field: stored for Card/Digital payments
- PATCH `/api/transactions/:id` to update status/reference (mark pending as paid)

### Electron Desktop Wrapper
- `public/electron.cjs` — dev + production modes
- `public/preload.cjs` — context bridge
- `package.json` — electron-builder for Windows NSIS + portable

---

## What Remains ⬜

### High Priority
- [x] **Mark pending as paid** — "Mark Paid" button on pending rows in Transaction History (calls PATCH /api/transactions/:id)
- [ ] **Test Electron build end-to-end** — run `npm run electron-build-win` and verify .exe
- [ ] **Change password in Settings** — UI for current user to change own password

### Medium Priority
- [x] **Transaction History** — `customer_name` column, `payment_reference` display, status badge (paid/pending) ✅
- [x] **Transaction History** — "Mark as Paid" button on pending rows ✅
- [ ] **Low stock alert** — Dashboard "See Details" navigates to Inventory filtered by low stock
- [ ] **Transaction History: API-level date filter** — currently client-side

### Low Priority
- [ ] **Thermal printer config** — receipt uses `window.print()`
- [ ] **CSV export for transactions**
- [ ] **App icon** — custom .exe/taskbar icon
- [ ] **User role restrictions on cashier** — cashier currently sees all nav items; could restrict to POS + Transactions only

---

## Dev Commands

```bash
npm install                 # Install dependencies
npm run setup-db            # Initialize SQLite database + seed
npm run dev                 # Start backend (5000) + frontend (3000)
npm run electron-dev        # Full Electron dev mode
npm run build               # Build React app to dist/
npm run electron-build-win  # Build Windows .exe to release/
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
| POS Sale view | `src/components/POSView.jsx` |
| HR / User Mgmt | `src/components/HRView.jsx` |
| Inventory + Stock Mgmt | `src/components/InventoryView.jsx` |
| Express server | `backend/server.js` |
| Database init | `backend/database.js` |
| Auth routes | `backend/routes/auth.js` |
| Stock ledger routes | `backend/routes/stock-movements.js` |
| Transaction routes | `backend/routes/transactions.js` |
| Electron main | `public/electron.cjs` |
| Tailwind styles | `src/styles/globals.css` |
| API calls | `src/utils/api.js` |
| DB in dev | `database.db` (project root) |
| DB in production | `%APPDATA%/textile-pos/textile-pos.db` |
