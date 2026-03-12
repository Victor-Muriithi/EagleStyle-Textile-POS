# Component Specifications - FlowStock Design Aesthetic

## Design System Details

### Typography
```css
/* Fonts to import from Google Fonts */
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&display=swap');

Headings: Space Grotesk (600, 700) - Bold, modern
Body: Inter (400, 500) - Clean, readable
```

### Color Palette (Tailwind Custom Config)
```
Primary Blue: #2563EB (used for interactive elements, charts)
Secondary Green: #10B981 (positive actions, up trends)
Orange/Amber: #F59E0B (warnings, highlights)
Red: #EF4444 (negative, alerts, stock issues)
Neutral White: #FFFFFF
Neutral Light: #F3F4F6 (backgrounds)
Neutral Lighter: #E5E7EB (borders)
Neutral Gray: #9CA3AF (secondary text)
Neutral Dark Gray: #6B7280 (primary text)
Neutral Darker: #374151 (emphasis)
Neutral Darkest: #1F2937 (headers)
```

---

## Component: Dashboard.jsx

**Purpose**: Analytics and reporting view matching FlowStock design

**Layout**:
```
┌─────────────────────────────────────────────────┐
│ Header: "Reports & Analytics"  [Time] [Menu]   │
├─────────────────────────────────────────────────┤
│  [Total Sales]  [Low Stock]  [Out of Stock]    │
│   ₹1,250 ↑29%  12 Items      20%               │
├─────────────────────────────────────────────────┤
│  [Stock Overview]          [Inventory Distribution] │
│  ₹1250 (chart)             Pie Chart (Electronics 48%
│                             Clothing 32%, Furniture 13%) │
├─────────────────────────────────────────────────┤
│  [Sales Trend - Bar Chart with months]        │
└─────────────────────────────────────────────────┘
```

**Features**:
- KPI cards with trend indicators (↑ green, ↓ red)
- Bar chart: Sales by month (recharts)
- Pie chart: Inventory distribution by category
- "See Details" buttons on each card
- Color-coded product status
- Responsive grid (1 col mobile, 2 col tablet, 3 col desktop)

**Colors**:
- Background: #F3F4F6
- Cards: #FFFFFF with subtle shadow
- Charts: Blue #2563EB, Green #10B981, Orange #F59E0B

---

## Component: POSView.jsx

**Purpose**: Main point-of-sale interface for transactions

**Layout**:
```
┌─────────────────────────────────────────────────┐
│         [Product Search]                        │
├─────────────────────────────────────────────────┤
│                                   │             │
│  [Product Grid]                  │   [CART]    │
│  - Sewing Thread                 │             │
│  - Embroidery Thread (Search)    │  Items: 0   │
│  - Color variants                │   [Price]   │
│  - Price display                 │             │
│                                   │   [Pay]    │
│                                   │             │
└─────────────────────────────────────────────────┘
```

**Features**:
- Category-based product display (Sewing, Embroidery, etc.)
- Search by product name, color, or SKU
- Product cards show: Name, SKU, Price
- Hover effect: Scale up, highlight border
- Quick-add button (+ icon)

**Colors**:
- Product cards: White background, 1px gray border (#E5E7EB)
- Hover: Blue border #2563EB
- Price: Green #10B981
- Search bar: Light gray #F3F4F6

---

## Component: CartPanel.jsx

**Purpose**: Shopping cart and checkout interface

**Layout**:
```
┌──────────────────────┐
│ 🛒 CART         [5]  │
├──────────────────────┤
│ Item 1          x2   │
│ ₹140.00        [-] 2 [+] │
│                [🗑]  │
├──────────────────────┤
│ Item 2          x1   │
│ ₹230.00        [-] 1 [+] │
│                [🗑]  │
├──────────────────────┤
│ Subtotal: ₹600.00   │
│ Tax (8%): ₹48.00    │
│ ────────────────────│
│ TOTAL:  ₹648.00     │
├──────────────────────┤
│ [Complete Sale]      │
│ [Clear Cart]        │
└──────────────────────┘
```

**Features**:
- Fixed sticky position (right side)
- Item quantity controls (-, count, +)
- Delete button (trash icon)
- Real-time calculations
- Tax rate configurable
- Payment button prominent (large, blue)
- Clear cart button (secondary)
- Item count badge

**Colors**:
- Background: White
- Accent: Blue #2563EB for payment button
- Subtotal row: Normal text
- Total row: Bold, larger text, green highlight
- Quantity buttons: Gray background

---

## Component: ProductGrid.jsx

**Purpose**: Searchable product catalog display

**Grid Layout**:
```
Category Title (all caps, gray)
┌──────┬──────┬──────┬──────┐
│ Prod │ Prod │ Prod │ Prod │
│ ₹70  │ ₹70  │ ₹70  │ ₹70  │
└──────┴──────┴──────┴──────┘

Category Title 2
┌──────┬──────┬──────┬──────┐
│ Prod │ Prod │ Prod │ Prod │
│ ₹230 │ ₹230 │ ₹230 │ ₹230 │
└──────┴──────┴──────┴──────┘
```

**Features**:
- 4 columns on desktop, 2 on tablet, 1 on mobile
- Products grouped by category
- Search filters products in real-time
- Product card: Image placeholder, Name, Color, SKU, Price
- Hover animation: Slight shadow, scale 1.02
- Click/tap adds to cart

**Colors**:
- Card background: White
- Category label: #6B7280 (gray)
- Product name: #1F2937 (dark)
- Price: #10B981 (green, bold)
- Card border: #E5E7EB (light gray)

---

## Component: ReceiptModal.jsx

**Purpose**: Display and print receipt as PDF

**Layout**:
```
╔═══════════════════════════════╗
║   TEXTILE POS SYSTEM          ║
║   [Business Name]             ║
║   Receipt #2024-00145         ║
║   2024-01-15 10:30 AM         ║
╠═══════════════════════════════╣
║ ITEMS                         ║
║ Sewing Thread (White)  x 2    ║
║                    ₹140.00    ║
║ Embroidery Thread     x 1     ║
║                    ₹300.00    ║
╠═══════════════════════════════╣
║ Subtotal:           ₹440.00   ║
║ Tax (8%):            ₹35.20   ║
║ TOTAL:              ₹475.20   ║
╠═══════════════════════════════╣
║ Payment: Cash                 ║
║ Status: Completed             ║
╚═══════════════════════════════╝
```

**Features**:
- Modal dialog overlay (dark background)
- PDF-ready layout
- Print button (sends to printer)
- Download button (saves as PDF)
- Close button (X icon)
- Business info at top
- Itemized list
- Calculations
- Payment method
- Timestamp

**Colors**:
- Modal background: White
- Borders: Thin lines #9CA3AF
- Text: #1F2937 (dark)
- Totals: Bold, emphasize
- Buttons: Blue background

---

## Component: Header.jsx

**Purpose**: Top navigation bar

**Layout**:
```
┌────────────────────────────────────────────────┐
│ [Logo] RetailOS  [Search]    [Time]  [⚙]    │
└────────────────────────────────────────────────┘
```

**Features**:
- Logo + app name (left)
- Global search bar (center)
- Current time (right)
- Settings icon (right)
- Sticky to top
- Subtle shadow below
- High z-index

**Colors**:
- Background: White
- Text: #1F2937
- Search box: #F3F4F6
- Icons: #6B7280

---

## Component: Sidebar.jsx

**Purpose**: Left navigation menu (collapsible on mobile)

**Layout**:
```
┌──────────────────────┐
│ [☰] Navigation       │
├──────────────────────┤
│ [📊] Dashboard       │
│ [🛒] Sales          │
│ [📦] Inventory      │
│ [📋] Reports        │
│ [⚙] Settings       │
│ [↗] Logout         │
└──────────────────────┘
```

**Features**:
- Active state highlighting
- Icon + label
- Smooth transitions
- Collapsible on mobile
- Icons from lucide-react
- Hover effects (highlight background)

**Colors**:
- Background: #F3F4F6
- Active item: Blue background #2563EB with white text
- Hover: Light blue background
- Text: #374151
- Icons: 20px size

---

## Styling Guidelines

### Shadows (Tailwind)
```css
/* Card shadows - subtle depth */
shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05)
shadow: 0 1px 3px rgba(0, 0, 0, 0.1)

/* Hover shadows - interactive feedback */
hover:shadow-md: 0 4px 6px rgba(0, 0, 0, 0.1)
```

### Spacing
```css
/* Consistent spacing system */
p-4: 16px (card padding)
gap-4: 16px (between items)
mb-6: 24px (section spacing)
mt-8: 32px (major sections)
```

### Borders
```css
border: 1px solid #E5E7EB
border-2: 2px (emphasis)
rounded-lg: border-radius: 8px
rounded-xl: border-radius: 12px (cards)
```

### Transitions
```css
transition-all
duration-200: 200ms (quick)
duration-300: 300ms (normal)
ease-in-out: smooth motion
```

### Responsive Breakpoints
```
Mobile: < 640px    (1 column, full width)
Tablet: 640-1024px (2 columns)
Desktop: > 1024px  (3+ columns)
```

---

## Interactive States

### Buttons
```
Default: 
  background: #2563EB
  color: white
  
Hover:
  background: #1D4ED8 (darker)
  shadow: 0 4px 6px rgba(37, 99, 235, 0.1)
  
Active/Pressed:
  background: #1E40AF
  transform: scale(0.98)
  
Disabled:
  background: #D1D5DB
  opacity: 0.5
  cursor: not-allowed
```

### Cards
```
Default:
  background: white
  border: 1px solid #E5E7EB
  
Hover:
  border: 1px solid #2563EB
  shadow: 0 4px 6px rgba(0, 0, 0, 0.1)
  transform: translateY(-2px)
  
Active:
  background: #F3F4F6
```

### Input Fields
```
Default:
  border: 1px solid #E5E7EB
  background: #F9FAFB
  
Focus:
  border: 2px solid #2563EB
  background: white
  outline: none
  shadow: 0 0 0 3px rgba(37, 99, 235, 0.1)
```

---

## Animation Details

### Page Transitions
```css
opacity: 0 → 1
duration: 300ms
```

### Chart Animations
```css
Staggered bar rise:
  duration: 1s
  delay: varying per item (0ms, 100ms, 200ms, etc.)
```

### Hover Effects
```css
Button scale: 1 → 1.05 (duration 200ms)
Card shadow: subtle → prominent (200ms)
Icon color: gray → blue (200ms)
```

---

## Mobile Responsive Design

### Portrait (Mobile)
- Sidebar: Hidden (hamburger menu)
- Cart: Below products
- Dashboard: Single column
- Navigation: Bottom or slide-out menu

### Landscape (Tablet)
- Sidebar: Visible but narrow (100px)
- 2-column layout
- 2 charts side-by-side

### Desktop (1024px+)
- Sidebar: Full width (250px)
- 3+ column layouts
- All features visible

---

## Accessibility

### Keyboard Navigation
```
Tab: Move between elements
Enter: Activate buttons/links
Escape: Close modals
Arrow keys: Navigate menus
```

### ARIA Labels
```
<button aria-label="Add item to cart">+</button>
<div role="alert">Low stock alert</div>
<nav aria-label="Main navigation">...</nav>
```

### Color Contrast
- Text on white: AA compliant (#333+)
- Buttons: AA compliant
- Charts: Color-blind friendly (not red/green only)

---

This specification ensures all components follow the FlowStock aesthetic with consistent design language, professional appearance, and excellent user experience.
