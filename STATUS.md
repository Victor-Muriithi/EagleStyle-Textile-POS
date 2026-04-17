# EagleStyle Textile POS — Project Status

## Default Login
| Field    | Value   |
|----------|---------|
| Username | `admin` |
| Password | `admin` |

## Dev Commands
```bash
npm install                 # Install dependencies
npm run setup-db            # Initialize SQLite database + seed
npm run dev                 # Start backend (5000) + frontend (3000)
npm run electron-dev        # Full Electron dev mode
npm run build               # Build React app to dist/
npm run electron-build-win  # Build Windows .exe to release/
```

---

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

---

## Feature Checklist

### Backend — Core
- [x] Express server on port 5000
- [x] sql.js SQLite (no native bindings)
- [x] Auto-migrations on startup
- [x] Schema: products, transactions, transaction_items, stock_movements, users, customers
- [x] Seed: 25 products pre-loaded
- [x] Default admin seeded on startup

### Backend — Routes
- [x] `auth.js` — login, list/create/update/delete users, SHA-256 passwords
- [x] `products.js` — full CRUD with `unit`, `size` fields
- [x] `transactions.js` — create (pending/completed), list, get by ID, PATCH status/reference
- [x] `stock-movements.js` — list all or by product, create manual adjustments
- [x] `customers.js` — full CRUD
- [x] `reports.js` — summary, sales trend, inventory, top products, sales-by-payment

### Backend — Warehouse & Material Lots (NEW)
- [x] `material_lots` table — id, product_id, color, length_meters, remaining_meters, price_per_meter, location (shop/warehouse), status, created_at, notes
- [x] `piece_stock` table — id, product_id, location (shop/warehouse), quantity, UNIQUE(product_id, location)
- [x] `stock_transfers` table — audit log of warehouse→shop movements
- [x] `app_config` table — key/value store for migration flags (e.g. `real_inventory_v1`)
- [x] Migration: product names cleaned (strip " - Color"; color already in products.color column)
- [x] Migration: 6 material product types seeded (Fleece, Hoodie, Finnet, Canvas, Special Derrick, Normal Derrick)
- [x] Migration: `is_material` column on products; `lot_id`/`location`/`color` columns on transaction_items
- [x] Migration: piece_stock auto-populated from products.stock_quantity on first startup
- [x] Migration: `bulk_price`, `bulk_qty`, `bulk_label` columns on products
- [x] **Real inventory seeded (app_config guarded, runs once)**:
  - 15 Fleece shop lots (actual kg weights, 1.62 ratio)
  - 260 Fleece warehouse lots (14 colors, ~38.9m each estimated)
  - 29 Special Derrick shop lots (6 colors, Red FIFO-adjusted for yesterday's sales)
  - 5 Normal Derrick Navy shop lots
  - Piece stock: 6 sewing thread colors, embroidery thread, zips, stoppers, cords, elastics
  - 7 historical transactions (2026-04-15 × 6, 2026-04-16 × 1)
- [x] `material-lots.js` route — list (filter by type/color/location/status), add lot, patch price/notes
- [x] `piece-stock.js` route — list, receive, deduct
- [x] `stock-transfers.js` route — create transfer (full lot for material, quantity for pieces), list
- [x] Updated `transactions.js` — deducts from material_lots (lot_id) or piece_stock; `bulk` sale_mode deducts `bulk_qty` units
- [x] Updated `reports.js` — GET /api/reports/material-stats (meters sold, active lots, depleted rolls)

### Frontend — Auth & Navigation
- [x] Login screen with role badge
- [x] Session in localStorage as `pos_user`
- [x] Roles: admin | cashier
- [x] Sidebar: HR nav item visible to admin only
- [x] **30-minute inactivity auto-logout** — silent, no warning; resets on any mouse/key/touch event
- [ ] Cashier role restrictions — limit nav to POS + Transactions only

### Frontend — Dashboard
- [x] KPI cards (sales, transactions, customers)
- [x] Sales trend chart
- [x] Top products
- [x] Inventory pie chart
- [x] Stock overview (low stock alerts)
- [x] Material analytics — meters sold + remaining + lot counts per type (current month)
- [ ] Low stock alert "See Details" — navigates to Inventory filtered by low stock

### Frontend — POS View
- [x] Customer searchable dropdown (optional)
- [x] Add Item modal (searchable by name/SKU/color/category)
- [x] Items table grouped by category
- [x] Inline quantity editing
- [x] VAT toggle + totals bar (default OFF)
- [x] Payment modal (method + reference + paid/pending toggle)
- [x] Receipt modal with pending badge + payment reference
- [x] **Material flow (simplified)**: type → searchable color dropdown (stock only) → Cut/Whole Roll toggle → meters + price/m
- [x] **Whole Roll**: roll count input (R1/R2...) shown on receipt; Fleece shows kg→meters converter
- [x] **FIFO stock deduction**: backend auto-deducts from oldest lots by color when no lot_id
- [x] **Colors endpoint**: GET /api/material-lots/colors returns available colors + total meters
- [x] **Bulk/Unit toggle for piece items** — shown when product has `bulk_price`; switches price+label; sale_mode='bulk' stored; backend deducts `bulk_qty`

### Frontend — Inventory View (NEW DESIGN)
- [x] **Tab 1: Materials** — lots table: Type/Color/Original/Remaining/Price/m/Location/Status; filters by type, color, location, status; low-remaining alert icon
- [x] **Tab 2: Pieces** — product table showing Shop qty + Warehouse qty side by side; search + category filter
- [x] **Tab 3: Stock Intake** — material form (type/color/length/price/m/location) + piece form (product/qty/location); admin-only; Canvas auto-fills 50m
- [x] **Tab 4: Transfers** — move full material lot OR piece quantity from warehouse→shop; admin-only
- [x] **Tab 5: Activity Log** — transfers table + stock movements table combined

### Frontend — Transaction History
- [x] Search, payment + status filter, date range filter
- [x] Expandable rows with items
- [x] Customer name column
- [x] Payment reference display
- [x] Status badge (paid/pending)
- [x] Mark Paid button on pending rows
- [ ] API-level date filter (currently client-side)

### Frontend — Other Views
- [x] Customers — full CRUD
- [x] HR — admin-only, employee list, add/edit/deactivate/delete, role management
- [x] Settings — business info, tax rate, receipt footer, data export
- [ ] Settings — change password for current user

### Receipt & Printing
- [x] Receipt modal — items, totals, payment method, paid/pending badge
- [x] All material quantities shown in meters on receipt
- [x] **Receipt: reduce top padding, increase bottom padding** (80mm format)
- [x] **Receipt PDF: add customer name to printed/downloaded receipt**
- [x] **Receipt PDF: add Unit column** (roll × N / XM / pcs) — rolls grouped by color, show "roll × N" + total meters; sale_mode stored in DB
- [x] **VAT default unchecked** — toggle OFF by default; 16% only when customer requests ETR
- [x] **80mm Daily Report PDF** — summary KPIs, payment breakdown, top 8 items, transaction list; print + download from Dashboard
- [x] **A4 Monthly Report PDF** — professional layout: logo header, KPI boxes, payment breakdown, day-by-day table, top products, full transaction list
- [x] **Eagle Style logo** on POS receipt (async load, 80mm thermal) and A4 monthly report
- [x] **Receipt redesigned** — Eagle Style School Wear Ltd header, address, email, phones, modern 80mm layout
- [x] **Kg → Meters conversion in Stock Intake** — Fleece only; 1.62 ratio; auto-fills meters (editable to 1dp); clears when switching material
- [x] **Material sale flow** — confirmed: lot selection stays; whole roll deducts all meters
- [ ] Thermal printer config (currently uses window.print())
- [ ] CSV export for transactions

### Electron Desktop Wrapper
- [x] `public/electron.cjs` — dev + production modes
- [x] `public/preload.cjs` — context bridge
- [x] electron-builder config for Windows NSIS + portable
- [ ] Test Electron build end-to-end — verify .exe runs standalone
- [ ] Custom app icon (.ico for Windows)

---

## Data Model Reference

### Auth & Roles
- Session stored in `localStorage` as `pos_user`
- Admin: full access including Adjust Stock, Stock Mgmt, HR
- Cashier: POS + Transaction History (nav restriction pending)

### Material Lots (NEW)
- Each physical roll = one row in `material_lots`
- Same color can have multiple rows (different lengths = different rolls)
- `remaining_meters` decreases on sale; `status` = `active` / `depleted`
- Location: `shop` or `warehouse`
- Transfers warehouse→shop always move the **full lot**
- Receipt always shows meters sold (even for "whole roll" purchases)

### Piece Stock (NEW)
- All non-material items tracked per product + color + location
- Any item can exist in warehouse and/or shop
- Transfer moves a specified quantity from warehouse to shop

### Transactions
- Pending: `status='pending'` — stock still deducted at time of sale
- Completed: `status='completed'`
- `payment_reference` stored for Card/Digital payments

### Product Categories (priority order)
1. Material — Fleece, Hoodie, Finnet, Canvas, Special Derrick, Normal Derrick (unit: meters)
2. Sewing Thread
3. Embroidery Thread
4. Zips
5. Elastic / Cord / Twill Tape
6. Other (unit: pcs)
