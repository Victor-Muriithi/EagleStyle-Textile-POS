# Textile POS System - Claude Code Project Configuration

## Project Overview
Build a complete standalone desktop Point of Sale (POS) system for textile/tailoring business with a professional analytics dashboard design matching the FlowStock aesthetic.

## Tech Stack
- **Frontend**: React 18 + Vite
- **Backend**: Express.js + Node.js
- **Database**: SQLite3
- **Desktop**: Electron
- **PDF Generation**: jsPDF + html2canvas
- **Build**: Electron Forge

## Design System
**Font Family**: Inter (body), Space Grotesk (headings)
**Color Palette**:
- Primary Blue: #2563EB
- Secondary Green: #10B981
- Neutral: #F3F4F6, #E5E7EB, #9CA3AF, #6B7280, #374151, #1F2937
- Red Alert: #EF4444
- Charts: Blue (#3B82F6), Green (#10B981), Orange (#F59E0B)

## Product Inventory
```
Sewing Thread (7 colors): ₹70 each
- White, Royal Blue-549, Red-112, Royal Blue, Black, D.Navy-599, Green-220

Embroidery Thread (5 colors): ₹300 each
- Black, Red-563, Royal Blue-693, Yellow-521, White-B242

Derrick Material (5 colors): ₹230 each
- Green, Royal Blue, Red, Navy, Sky Blue

Fleece Jacket Zips (3 colors): ₹20 each
- Maroon, Black, Beige

1 Inch Elastic: ₹250
1.5 Inches Elastic: ₹300
Twill Tape (Fleece Code): ₹300
Plastic Cord lock: ₹5
Elastic Cord/Shock Cord: ₹10
```

## Directory Structure
```
textile-pos/
├── src/
│   ├── components/
│   │   ├── Dashboard.jsx       (Analytics view - FlowStock style)
│   │   ├── POSView.jsx         (Sales view)
│   │   ├── CartPanel.jsx       (Shopping cart)
│   │   ├── ProductGrid.jsx     (Product selection)
│   │   ├── ReceiptModal.jsx    (PDF receipt)
│   │   ├── Header.jsx          (Top navigation)
│   │   └── Sidebar.jsx         (Navigation menu)
│   ├── styles/
│   │   └── globals.css         (Tailwind + custom styles)
│   ├── utils/
│   │   ├── api.js              (Backend API calls)
│   │   ├── pdf.js              (Receipt PDF generation)
│   │   └── formatter.js        (Number/currency formatting)
│   ├── App.jsx                 (Main component)
│   └── main.jsx                (Entry point)
├── backend/
│   ├── server.js               (Express server)
│   ├── database.js             (SQLite initialization)
│   ├── routes/
│   │   ├── products.js         (Product endpoints)
│   │   ├── transactions.js     (Sales endpoints)
│   │   └── reports.js          (Analytics endpoints)
│   └── models/
│       ├── Product.js
│       ├── Transaction.js
│       └── TransactionItem.js
├── public/
│   ├── electron.js             (Electron main process)
│   └── preload.js              (Electron preload)
├── database/
│   └── schema.sql              (Database structure)
├── vite.config.js
├── package.json
└── README.md
```

## Database Schema
```sql
-- Products table
CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  sku TEXT UNIQUE,
  category TEXT,
  subcategory TEXT,
  color TEXT,
  price REAL NOT NULL,
  stock_quantity REAL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Transactions table
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  transaction_number TEXT UNIQUE,
  transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  subtotal REAL,
  tax_amount REAL,
  total REAL,
  payment_method TEXT,
  status TEXT DEFAULT 'completed'
);

-- Transaction items table
CREATE TABLE transaction_items (
  id INTEGER PRIMARY KEY,
  transaction_id INTEGER,
  product_id INTEGER,
  quantity REAL,
  unit_price REAL,
  line_total REAL,
  FOREIGN KEY (transaction_id) REFERENCES transactions(id),
  FOREIGN KEY (product_id) REFERENCES products(id)
);
```

## Features to Implement

### 1. Dashboard (Analytics View)
- Total Sales chart (monthly)
- Low Stock Items widget
- Out of Stock tracker
- Stock Overview (inventory value)
- Sales by Payment Method
- Inventory Distribution pie charts
- Real-time metrics and KPIs

### 2. POS Sales View
- Product search by name/SKU/color
- Quick add to cart
- Quantity adjustment
- Remove items
- Calculate subtotal, tax (8%), total
- Payment method selection (Cash/Card/Digital)
- Receipt generation and print

### 3. Transaction History
- View all completed transactions
- Search and filter
- Reprint receipts
- Export to CSV

### 4. Reports & Analytics
- Daily/Monthly/Yearly sales
- Top selling products
- Inventory alerts
- Low stock notifications
- Revenue trends

### 5. Settings
- Edit business info
- Update tax rate
- Printer configuration
- Database backup/restore

## Key Commands for Claude Code

Run these in sequence:

```bash
# 1. Initialize project
cd textile-pos
npm install

# 2. Setup database
npm run setup-db

# 3. Start development (frontend on 3000, backend on 5000)
npm run dev

# 4. Build for production
npm run build

# 5. Create Electron app
npm run electron-dev

# 6. Package as executable
npm run electron-build
```

## Custom Commands (to be created)

```bash
/setup-complete      # Run all setup steps
/add-products        # Load products from CSV
/test-api            # Test backend endpoints
/build-exe           # Create Windows executable
/generate-docs       # Create user documentation
```

## Implementation Rules

1. **Styling**: Use Tailwind CSS with custom CSS for FlowStock aesthetic
2. **Fonts**: Import and use Inter + Space Grotesk from Google Fonts
3. **Responsive**: Mobile-first, works on 1024px+ screens
4. **Accessibility**: Proper ARIA labels, keyboard navigation
5. **Error Handling**: User-friendly error messages
6. **Performance**: Lazy loading, code splitting, optimized renders
7. **Security**: Input validation, SQL injection prevention
8. **Testing**: Sample data pre-loaded for testing

## Receipt Format (PDF)
```
═══════════════════════════════
       TEXTILE POS SYSTEM
       [Business Name]
       [Date & Time]
       Receipt #[NUMBER]
═══════════════════════════════

ITEMS:
Item Name         Qty  Price   Total
─────────────────────────────────
[Product]        [qty] [price] [total]

SUBTOTAL:              ₹[amount]
TAX (8%):              ₹[amount]
─────────────────────────────────
TOTAL:                 ₹[amount]

PAYMENT METHOD: [method]
═══════════════════════════════
Thank you for your purchase!
Print Date: [timestamp]
═══════════════════════════════
```

## API Endpoints

### Products
- `GET /api/products` - List all products
- `GET /api/products/:id` - Get product details
- `GET /api/products/search?q=term` - Search products
- `POST /api/products` - Add product
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product

### Transactions
- `POST /api/transactions` - Create new transaction
- `GET /api/transactions` - List all transactions
- `GET /api/transactions/:id` - Get transaction details
- `GET /api/transactions/date-range?from=X&to=Y` - Filter by date

### Reports
- `GET /api/reports/summary` - Daily summary
- `GET /api/reports/sales-trend` - Sales trend data
- `GET /api/reports/inventory` - Stock levels
- `GET /api/reports/top-products` - Best sellers

## Output Deliverables
1. ✅ Complete React app (ready to run)
2. ✅ Express backend (with SQLite)
3. ✅ Electron desktop wrapper
4. ✅ Build scripts for .exe/.dmg/.AppImage
5. ✅ Pre-loaded product inventory
6. ✅ Sample transactions for demo
7. ✅ User documentation
8. ✅ Installation guide

## Success Criteria
- [ ] App starts without errors
- [ ] All products loaded from database
- [ ] Can add items to cart
- [ ] Receipt generates as PDF
- [ ] Can print receipt to printer
- [ ] Dashboard shows analytics
- [ ] Transaction history works
- [ ] Electron app runs standalone
- [ ] .exe/installer created
- [ ] Works on Windows 10+, Mac, Linux

## Notes
- Use only Tailwind's core utility classes (no external UI library)
- SVG icons from lucide-react only
- Keep component file sizes under 500 lines
- All state managed with React hooks
- Backend returns JSON responses
- Database syncs automatically
