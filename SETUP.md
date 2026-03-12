# Textile POS - Setup & Installation Guide

## Prerequisites

Before starting with Claude Code, ensure you have:

```bash
# Check Node.js version (need 16+)
node --version

# Check npm version (need 8+)
npm --version
```

If not installed, download from nodejs.org

## Step 1: Initial Setup with Claude Code

### Install Claude Code
```bash
# macOS/Linux
curl -LsSf https://code.claude.com/install.sh | sh

# Windows
# Download from https://code.claude.com or use:
# choco install claude-code (if using Chocolatey)
```

### Verify Installation
```bash
claude --version
claude --help
```

## Step 2: Create Project with Claude Code

```bash
# Create project directory
mkdir textile-pos
cd textile-pos

# Initialize Claude Code in this directory
claude

# You'll be prompted to log in with your Claude account
# (Pro, Max, or Enterprise subscription required)
```

## Step 3: Generate Project Structure

Once in Claude Code, run these commands in sequence:

```bash
# Initialize Node.js project
npm init -y

# Claude Code will set up the directory structure
# Ask Claude Code:
"Create the complete directory structure for a React + Electron + Express POS system 
 based on the CLAUDE.md specification. Include all folders and placeholder files."

# Install base dependencies
npm install react react-dom vite @vitejs/plugin-react
npm install express cors dotenv sqlite3 body-parser
npm install electron electron-builder --save-dev
npm install tailwindcss postcss autoprefixer --save-dev
npm install @lucide-react html2canvas jspdf

# Setup Tailwind
npx tailwindcss init -p
```

## Step 4: Ask Claude Code to Build Components

In Claude Code terminal, give these sequential commands:

```bash
# 1. Create the database layer
"Create the SQLite database initialization script in backend/database.js
 that creates all tables from the schema in CLAUDE.md"

# 2. Create backend API
"Create Express server in backend/server.js with:
 - CORS enabled
 - Routes for products, transactions, and reports
 - All endpoints from the API specification"

# 3. Create React components
"Create all React components in src/components/:
 - Dashboard.jsx (with FlowStock aesthetic, charts for sales/inventory)
 - POSView.jsx (main sales interface)
 - CartPanel.jsx (shopping cart with calculations)
 - ProductGrid.jsx (searchable product display)
 - ReceiptModal.jsx (PDF receipt generation)
 - Header.jsx (top navigation)
 - Sidebar.jsx (menu navigation)
 
 Use Inter and Space Grotesk fonts, Tailwind CSS only, lucide-react icons only"

# 4. Create utilities
"Create utility functions in src/utils/:
 - api.js (fetch calls to backend)
 - pdf.js (receipt PDF generation using jsPDF)
 - formatter.js (currency and number formatting)"

# 5. Create main app files
"Create App.jsx and main.jsx for React app entry point
 with routing between Dashboard, POSView, and History views"

# 6. Setup Tailwind configuration
"Create tailwind.config.js with custom colors matching CLAUDE.md:
 - Primary Blue: #2563EB
 - Secondary Green: #10B981
 - Neutral grays: #F3F4F6, #E5E7EB, etc."
```

## Step 5: Configure Vite

```bash
# Create vite.config.js with React plugin
# Ask Claude Code:
"Create vite.config.js for React development with:
 - React plugin enabled
 - Port 3000 for dev server
 - Build output to dist/"
```

## Step 6: Setup Electron

```bash
# Ask Claude Code in terminal:
"Create public/electron.js (Electron main process) that:
 - Opens dev server URL (http://localhost:3000) in development
 - Opens packaged app in production
 - Handles window creation and lifecycle
 
 Create public/preload.js with Electron IPC handlers"

# Add to package.json scripts
"Update package.json scripts to include:
 - 'npm run dev' - starts React dev server and backend concurrently
 - 'npm run build' - builds React for production
 - 'npm run electron-dev' - runs Electron in development
 - 'npm run electron-build' - packages Electron app as executable"
```

## Step 7: Load Product Inventory

```bash
# Ask Claude Code:
"Create a SQL seed file database/seed.sql that inserts all 25 products
 from the inventory list in CLAUDE.md into the products table.
 Include all colors, categories, SKUs, and prices."

# Run the seed
# Ask Claude Code:
"Execute database/seed.sql to populate the products table with all textile products"
```

## Step 8: Test Application

```bash
# Start backend and frontend together
npm run dev

# In another terminal, start Electron
npm run electron-dev

# Test checklist:
# ✓ App loads without errors
# ✓ Products appear in grid
# ✓ Can search products
# ✓ Can add items to cart
# ✓ Cart calculations work (subtotal + tax)
# ✓ Dashboard shows analytics
# ✓ Receipt generates as PDF
```

## Step 9: Build Executable

```bash
# Ask Claude Code to package for your OS:

# For Windows (.exe)
npm run electron-build -- --win

# For Mac (.dmg)
npm run electron-build -- --mac

# For Linux (.AppImage)
npm run electron-build -- --linux

# Output files appear in: ./release/ or ./dist/
```

## File Structure After Setup

```
textile-pos/
├── .claude/                    # Claude Code config (auto-created)
├── src/
│   ├── components/
│   │   ├── Dashboard.jsx       ✅ Will be created
│   │   ├── POSView.jsx         ✅ Will be created
│   │   ├── CartPanel.jsx       ✅ Will be created
│   │   ├── ProductGrid.jsx     ✅ Will be created
│   │   ├── ReceiptModal.jsx    ✅ Will be created
│   │   ├── Header.jsx          ✅ Will be created
│   │   └── Sidebar.jsx         ✅ Will be created
│   ├── utils/
│   │   ├── api.js              ✅ Will be created
│   │   ├── pdf.js              ✅ Will be created
│   │   └── formatter.js        ✅ Will be created
│   ├── App.jsx                 ✅ Will be created
│   └── main.jsx                ✅ Will be created
├── backend/
│   ├── server.js               ✅ Will be created
│   ├── database.js             ✅ Will be created
│   └── routes/
│       ├── products.js         ✅ Will be created
│       ├── transactions.js     ✅ Will be created
│       └── reports.js          ✅ Will be created
├── public/
│   ├── electron.js             ✅ Will be created
│   └── preload.js              ✅ Will be created
├── database/
│   ├── schema.sql              ✅ Will be created
│   └── seed.sql                ✅ Will be created
├── vite.config.js              ✅ Will be created
├── tailwind.config.js          ✅ Will be created
├── postcss.config.js           ✅ Will be created
├── package.json                ✅ Will be created
└── CLAUDE.md                   📄 You have this
```

## Key Claude Code Commands

```bash
# While in Claude Code terminal:

# Get help
/help

# List all available commands
/commands

# Create a custom command
/commands add build-all "npm run build && npm run electron-build"

# See what files have been modified
/status

# Review changes before committing
/diff

# Setup Git workflow
/git init
/git commit "Initial POS system setup"

# Run background tasks (continue working while building)
Ctrl+B   # Sends current task to background

# Monitor running tasks
/tasks
/task status <task-id>
/task output <task-id>

# Use different models (Sonnet is faster, Opus is more capable)
/model sonnet   # Switch to Sonnet
/model opus     # Switch to Opus
/status         # Check current model
```

## Troubleshooting

### "Cannot find module" errors
```bash
# Ensure all dependencies installed
npm install

# Check node_modules exists
ls -la node_modules | head
```

### Backend not connecting
```bash
# Make sure Express server is running on port 5000
# Check backend/server.js listens on 5000
# Try: curl http://localhost:5000/api/products
```

### Electron won't start
```bash
# Clear Electron cache
rm -rf ~/.electron

# Rebuild native modules
npm rebuild

# Try electron-dev again
npm run electron-dev
```

### Database not found
```bash
# Verify database.db exists
ls -la database.db

# If missing, reinitialize:
npm run setup-db

# Run seed file:
sqlite3 database.db < database/seed.sql
```

### Port 3000 already in use
```bash
# Kill process on port 3000
# On Windows: netstat -ano | findstr :3000
# On Mac/Linux: lsof -i :3000

# Or change port in vite.config.js to 3001
```

## Next Steps After Setup

1. **Customize**: Edit colors, fonts, logos in components
2. **Test**: Run through complete sales transaction
3. **Backup**: Save database regularly
4. **Deploy**: Share .exe with team
5. **Iterate**: Gather feedback and improve

## Support

If Claude Code gets stuck:
```bash
# Clear context and start fresh
/clear

# View recent chat history
/history

# Save progress
/commit "Feature: Dashboard complete"

# Get Claude to explain what to do next
"What should I do to complete this project? Step by step."
```

## Distributing to Other Computers

Once .exe is built:

```bash
# Copy from release folder
cp release/TextilePOS-Setup.exe ~/Desktop/

# Share via:
- USB drive
- Google Drive / Dropbox
- Email
- Network share

# Installation on target computer:
1. Download TextilePOS-Setup.exe
2. Double-click to run installer
3. Follow installation wizard
4. App appears in Start Menu / Applications
5. Launch and start using!
```

## Database Backup

```bash
# Backup command (add to package.json scripts)
npm run backup

# This copies database.db to:
# database/backups/database-YYYY-MM-DD.db

# To restore:
cp database/backups/database-2024-01-15.db database.db
npm run dev
```

---

**Total Setup Time**: ~30-45 minutes (first time)
**Subsequent Builds**: ~5-10 minutes
**Ready to Share**: Immediately after successful build
