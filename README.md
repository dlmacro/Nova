# ⚡ Nova POS

A modern, futuristic **Point-of-Sale** system built with **React**, **Tailwind CSS**, and a self-contained **JavaScript database** (localStorage — no backend, no setup). Light theme, glassy gradients, smooth micro-interactions. Runs in any browser or as a native **Windows desktop app** (Electron).

## ⬇️ Download

Grab the latest Windows installer:

**[Nova_POS_Setup.exe](https://www.dspace.icu/nova/Nova_POS_Setup.exe)**

Runs offline, no server required. Comes with a **14-day free trial**; a one-time, node-locked **Pro · Lifetime** license unlocks it forever on that machine.

## ✨ Features

| Module | What it does |
| --- | --- |
| **Register** | Product grid with category filters, live search & **barcode scanning** (type/scan + Enter), cart with quantity controls, discounts (% or flat), tax, multi-method checkout (**Cash / Card / Wallet**), cash-tendered & change calculator, printable receipt. |
| **Dashboard** | Today's revenue with trend vs. yesterday, orders, gross profit, AOV, 14-day revenue chart, best sellers, recent orders, low-stock alerts. |
| **Inventory** | Full product CRUD, categories, cost/price/margin, stock tracking, low-stock & out-of-stock badges, stock value. |
| **Customers** | Loyalty members CRUD, points (auto-earned per purchase), lifetime spend, order counts. |
| **Transactions** | Searchable order history, filters (all/today/refunded), receipt viewer, **refunds** that restock items. |
| **Reports** | KPIs (revenue, profit, margin), daily revenue bars, sales by payment method (donut), revenue by category, 7/14/30-day ranges. |
| **Settings** | Store profile, currency (6 options), tax rate, low-stock threshold, receipt footer, **JSON backup export** & factory reset. |

Stock auto-decrements on sale and restocks on refund. Loyalty points accrue automatically. All data persists in your browser.

### 🛒 AI Smart Checkout

Connect an AI vision / RFID checkout table and drop a whole basket at once — Nova POS bulk-adds every item in a single pass via WebSocket, DOM-event or a direct API bridge, with stock validation and optional weight reconciliation.

### 🔐 Licensing

Node-locked, challenge–response activation (`src/license/licenseCore.js`): the app derives a machine **Request Code**, the producer issues a single **activation key** bound to it, and the app validates that key against its own request code. One key activates exactly one machine. A built-in **14-day trial** runs before activation.

## 🚀 Getting started

```bash
npm install
npm run dev      # start dev server → http://localhost:5173
npm run build    # production build into dist/
npm run preview  # preview the production build
```

### 🖥️ Desktop app (Electron)

```bash
npm run app          # build + launch the desktop app locally
npm run dist:win     # build a Windows NSIS installer into release/
npm run dist:portable # build a portable Windows .exe
```

## 🧱 Tech & structure

- **React 18** + **Vite** • **Tailwind CSS** • **Recharts** • **lucide-react** icons • **Electron** desktop shell
- **JS database** — `src/db/database.js`: a tiny document store over `localStorage` with collections, CRUD, querying, pub/sub, and seed data. Reactive in React via `useSyncExternalStore` (`src/store/useDB.js`).

```
src/
├─ db/database.js        # the JavaScript database engine + sample data
├─ license/              # node-locked license core (challenge–response)
├─ services/             # smart-checkout bridge & integrations
├─ store/                # useDB (reactive reads), useCart, useToast, useLicense
├─ components/           # Sidebar, Modal, Receipt, Toaster, Activate/License, ui
└─ pages/                # Dashboard, Register, Inventory, Customers,
                         # Transactions, Reports, Settings
electron/                # main, preload & launch scripts for the desktop build
```

> 💡 First load seeds a demo café (20 products, customers, ~2 weeks of sales) so every screen looks alive. Reset anytime in **Settings → Data management**.
