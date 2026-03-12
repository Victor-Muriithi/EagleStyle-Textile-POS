# package.json & Build Scripts Configuration

This file specifies the exact `package.json` structure Claude Code should create.

## Complete package.json Template

```json
{
  "name": "textile-pos",
  "version": "1.0.0",
  "description": "Professional Point of Sale system for textile and tailoring businesses",
  "main": "backend/server.js",
  "type": "module",
  "homepage": "./",
  "author": "Your Name",
  "license": "MIT",
  "scripts": {
    "dev": "concurrently \"npm run backend\" \"npm run frontend\"",
    "backend": "node backend/server.js",
    "frontend": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "setup-db": "node backend/database.js",
    "seed-db": "sqlite3 database.db < database/seed.sql",
    "electron-dev": "concurrently \"npm run frontend\" \"wait-on http://localhost:3000 && electron .\"",
    "electron-build": "npm run build && electron-builder",
    "electron-build-win": "npm run build && electron-builder --win",
    "electron-build-mac": "npm run build && electron-builder --mac",
    "electron-build-linux": "npm run build && electron-builder --linux",
    "pack": "electron-builder --dir",
    "dist": "electron-builder",
    "lint": "eslint src/",
    "test": "vitest",
    "backup-db": "node scripts/backup.js",
    "restore-db": "node scripts/restore.js",
    "export-csv": "node scripts/export-csv.js",
    "clean": "rm -rf dist/ release/ build/ && npm install"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.21.0",
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "body-parser": "^1.20.2",
    "sqlite3": "^5.1.6",
    "dotenv": "^16.3.1",
    "axios": "^1.6.2",
    "jspdf": "^2.5.1",
    "html2canvas": "^1.4.1",
    "recharts": "^2.10.3",
    "lucide-react": "^0.292.0",
    "date-fns": "^2.30.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.2.1",
    "vite": "^5.0.8",
    "tailwindcss": "^3.4.0",
    "postcss": "^8.4.31",
    "autoprefixer": "^10.4.16",
    "electron": "^27.0.0",
    "electron-builder": "^24.6.4",
    "concurrently": "^8.2.2",
    "wait-on": "^7.1.0",
    "eslint": "^8.54.0",
    "eslint-plugin-react": "^7.33.2",
    "vitest": "^1.0.4",
    "@testing-library/react": "^14.1.2"
  },
  "build": {
    "appId": "com.textilepos.app",
    "productName": "Textile POS",
    "directories": {
      "buildResources": "assets",
      "output": "release"
    },
    "files": [
      "dist/**/*",
      "node_modules/**/*",
      "package.json",
      "public/electron.js",
      "public/preload.js",
      "database.db"
    ],
    "win": {
      "target": [
        "nsis",
        "portable"
      ],
      "artifactName": "${productName}-${version}.${ext}"
    },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true,
      "createDesktopShortcut": true,
      "createStartMenuShortcut": true,
      "shortcutName": "Textile POS"
    },
    "portable": {
      "artifactName": "${productName}-Portable.${ext}"
    },
    "mac": {
      "target": [
        "dmg",
        "zip"
      ],
      "category": "public.app-category.business",
      "artifactName": "${productName}-${version}.${ext}"
    },
    "dmg": {
      "contents": [
        {
          "x": 110,
          "y": 150,
          "type": "file"
        },
        {
          "x": 240,
          "y": 150,
          "type": "link",
          "path": "/Applications"
        }
      ]
    },
    "linux": {
      "target": [
        "AppImage",
        "deb"
      ],
      "category": "Utility",
      "artifactName": "${productName}-${version}.${ext}"
    }
  },
  "engines": {
    "node": ">=16.0.0",
    "npm": ">=8.0.0"
  }
}
```

---

## Script Explanations

### Development Scripts

#### `npm run dev`
Starts both backend and frontend simultaneously
```bash
npm run dev
# Runs:
# - Node.js Express server on http://localhost:5000
# - Vite dev server on http://localhost:3000
# - Hot reload enabled on both
```

#### `npm run frontend`
Starts only React development server
```bash
npm run frontend
# Vite on port 3000
# Use for frontend-only development
```

#### `npm run backend`
Starts only Express backend server
```bash
npm run backend
# Node.js on port 5000
# Use for API testing
```

---

### Building Scripts

#### `npm run build`
Builds React app for production
```bash
npm run build
# Output: dist/ folder
# Minified, optimized, ready for Electron
```

#### `npm run preview`
Preview production build locally
```bash
npm run preview
# Serves dist/ folder on http://localhost:4173
# Test production build before packaging
```

---

### Electron Scripts

#### `npm run electron-dev`
Runs app in development with Electron
```bash
npm run electron-dev
# Starts:
# 1. Vite dev server (React)
# 2. Electron window (points to localhost:3000)
# Use for testing Electron features
```

#### `npm run electron-build`
Packages app as executable
```bash
npm run electron-build
# Auto-detects OS and creates:
# - Windows: .exe installer + portable exe
# - Mac: .dmg and .zip
# - Linux: .AppImage and .deb
# Output: release/ folder
```

#### Platform-Specific Builds

```bash
# Windows only
npm run electron-build-win
# Output: release/Textile-POS-Setup.exe

# Mac only
npm run electron-build-mac
# Output: release/Textile-POS.dmg

# Linux only
npm run electron-build-linux
# Output: release/Textile-POS.AppImage
```

---

### Database Scripts

#### `npm run setup-db`
Initializes SQLite database
```bash
npm run setup-db
# Runs: backend/database.js
# Creates: database.db with all tables
# Creates folders: database/backups/
```

#### `npm run seed-db`
Loads product inventory
```bash
npm run seed-db
# Runs: database/seed.sql
# Inserts: All 25 products with colors, prices
# Populates: Example data for testing
```

---

### Database Management Scripts

#### `npm run backup-db`
Backs up current database
```bash
npm run backup-db
# Creates: database/backups/database-2024-01-15-10-30-45.db
# Happens automatically before updates
# Keep multiple backups for safety
```

#### `npm run restore-db`
Restores from backup
```bash
npm run restore-db
# Interactive prompt to select backup
# Restores: database.db from selected backup
# Use if database becomes corrupted
```

---

### Data Export Scripts

#### `npm run export-csv`
Exports transaction history
```bash
npm run export-csv
# Output: exports/transactions-2024-01-15.csv
# Columns: Transaction ID, Date, Items, Total, Payment Method
# Use for accounting/reporting
```

---

### Development Tools

#### `npm run lint`
Check code for errors
```bash
npm run lint
# Uses: ESLint
# Checks: src/ folder
# Reports: Syntax errors, style issues
# Optional: npm run lint -- --fix (auto-fix)
```

#### `npm run test`
Run unit tests
```bash
npm run test
# Uses: Vitest
# Runs: test files *.test.js
# Output: Coverage report
```

---

### Cleanup

#### `npm run clean`
Remove build artifacts and reinstall
```bash
npm run clean
# Deletes: dist/, release/, build/
# Reinstalls: node_modules/
# Use: To fix corrupted dependencies or start fresh
```

---

## Dependency Explanations

### Frontend
```
react, react-dom          - UI framework
react-router-dom          - Client-side routing (Dashboard/POS/History)
vite                      - Dev server & bundler (fast build)
tailwindcss               - CSS utility framework
postcss, autoprefixer     - CSS processing
```

### Backend
```
express                   - Web framework for APIs
cors                      - Enable cross-origin requests
body-parser               - Parse JSON request bodies
sqlite3                   - Database driver
dotenv                    - Environment variables (.env)
```

### PDF & Charts
```
jspdf                     - Generate PDF receipts
html2canvas               - Convert HTML to image for PDF
recharts                  - React chart library (line, bar, pie)
```

### UI & Utilities
```
lucide-react              - Icon library (20+ icons)
date-fns                  - Date formatting utilities
axios                     - HTTP client (alternative to fetch)
```

### Development Tools
```
electron, electron-builder - Desktop app packaging
concurrently              - Run multiple npm scripts
wait-on                   - Wait for server to start
eslint                    - Code linting
vitest, @testing-library  - Testing framework
```

---

## Installation Order

Claude Code should run these in sequence:

```bash
# 1. Initialize Node project
npm init -y

# 2. Install frontend dependencies
npm install react react-dom react-router-dom

# 3. Install build tools
npm install --save-dev vite @vitejs/plugin-react tailwindcss postcss autoprefixer

# 4. Install backend dependencies
npm install express cors body-parser sqlite3 dotenv

# 5. Install UI/utilities
npm install lucide-react recharts jspdf html2canvas date-fns axios

# 6. Install Electron & build
npm install --save-dev electron electron-builder concurrently wait-on

# 7. Install dev tools
npm install --save-dev eslint eslint-plugin-react vitest @testing-library/react

# Verify all installed
npm list
```

---

## Environment Variables (.env)

Create a `.env` file in project root:

```env
# Backend
NODE_ENV=development
PORT=5000
DATABASE_PATH=./database.db

# Frontend
VITE_API_URL=http://localhost:5000/api
VITE_APP_NAME=Textile POS

# Business Config
BUSINESS_NAME=Your Textile Shop
BUSINESS_PHONE=+91 XXXXXXXXXX
BUSINESS_EMAIL=owner@textile.com
TAX_RATE=0.08
```

---

## Concurrent Script Explanation

`concurrently` runs multiple scripts at once:

```json
"dev": "concurrently \"npm run backend\" \"npm run frontend\""
```

When you run `npm run dev`:
1. **Terminal 1**: `npm run backend` → Express on port 5000
2. **Terminal 2**: `npm run frontend` → Vite on port 3000
3. **Both run simultaneously** in same terminal
4. Press **Ctrl+C** to stop both

---

## Build Output Locations

After running build commands, files appear here:

```
Project Root
├── dist/                 (npm run build)
│   ├── index.html
│   ├── assets/
│   └── [React compiled]
├── release/              (npm run electron-build)
│   ├── TextilePOS-Setup.exe         (Windows installer)
│   ├── TextilePOS-Portable.exe      (Standalone Windows)
│   ├── TextilePOS-1.0.0.dmg         (Mac)
│   ├── TextilePOS-1.0.0.AppImage    (Linux)
│   └── builder-effective-config.yaml
├── database/
│   └── backups/          (Database backups)
└── exports/              (CSV exports)
    └── transactions-*.csv
```

---

## Electron Configuration Details

The `build` section in package.json controls how Electron packages the app:

### Key Settings
```json
"appId": "com.textilepos.app"
  → Unique identifier (required for auto-updates)

"productName": "Textile POS"
  → Name shown in taskbar, Start Menu

"directories.output": "release"
  → Where to save executables

"win.target": ["nsis", "portable"]
  → nsis: Creates installer (.exe setup)
  → portable: Standalone executable (no install)

"nsis.oneClick": false
  → User can choose installation location

"nsis.createDesktopShortcut": true
  → Adds shortcut to desktop

"mac.target": ["dmg", "zip"]
  → macOS formats

"linux.target": ["AppImage", "deb"]
  → Linux formats
```

---

## Quick Reference - Common Commands

```bash
# Development
npm run dev              # Start everything
npm run frontend         # React only
npm run backend          # Backend only

# Building
npm run build            # Build React
npm run electron-build   # Create executable

# Database
npm run setup-db         # Create database
npm run seed-db          # Load products

# Maintenance
npm run backup-db        # Backup data
npm run export-csv       # Export reports
npm run clean            # Reset everything

# Testing
npm run lint             # Check code
npm run test             # Run tests
```

---

## Troubleshooting Commands

```bash
# If npm packages not found
npm install

# If port 3000 is in use (macOS/Linux)
lsof -i :3000
kill -9 <PID>

# If port 5000 is in use
lsof -i :5000

# Clear npm cache
npm cache clean --force

# Reinstall all dependencies
rm -rf node_modules package-lock.json
npm install

# Check installed versions
npm list
npm list electron
npm list react
```

---

This package.json configuration, combined with the CLAUDE.md, SETUP.md, and COMPONENTS.md files, provides Claude Code with complete instructions to build your POS system from scratch.
