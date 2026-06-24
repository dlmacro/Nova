// ─────────────────────────────────────────────────────────────────────────────
// Nova POS — JS Database
// A tiny, dependency-free document database backed by localStorage.
// Provides collections with CRUD + querying, an in-memory cache, and a
// pub/sub layer so React views re-render when data changes.
// ─────────────────────────────────────────────────────────────────────────────

import { SHOP_TYPES, getShopType } from './shopPresets'
import { ensureTrialStart } from '../license/licenseCore'

const STORAGE_KEY = 'nova-pos-db-v1'

const SCHEMA = ['products', 'categories', 'customers', 'transactions', 'settings']

// Settings introduced in later versions — merged into existing databases on
// load so upgrades don't lose features (e.g. the security/lock options).
const SETTINGS_DEFAULTS = {
  pin: '0000',
  autoLock: true,
  autoLockMinutes: 5,
  licenseKey: null, // activation key once paid (trial start lives outside the DB)
}

let state = null
const listeners = new Set()

// ── persistence ──────────────────────────────────────────────────────────────
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch (e) {
    console.warn('Nova POS: failed to read database, reseeding.', e)
  }
  return null
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function emit() {
  listeners.forEach((fn) => fn())
}

function commit() {
  persist()
  emit()
}

// ── ids ──────────────────────────────────────────────────────────────────────
export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

// ── bootstrap ────────────────────────────────────────────────────────────────
export function initDB() {
  if (state) return
  state = load()
  if (!state || !SCHEMA.every((k) => state[k])) {
    state = seed()
  } else {
    // backfill any newly-added settings on existing installs
    state.settings = { ...SETTINGS_DEFAULTS, ...state.settings }
  }
  // Seed the external trial-start store (migrating any legacy in-DB value) so
  // it persists independently of the resettable database.
  ensureTrialStart(state.settings.trialStart)
  delete state.settings.trialStart // no longer stored in the DB
  persist()
}

export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

// ── collection helpers ───────────────────────────────────────────────────────
function col(name) {
  if (!state) initDB()
  return state[name]
}

export const db = {
  all(name) {
    return [...col(name)]
  },
  find(name, predicate) {
    return col(name).find(predicate)
  },
  get(name, id) {
    return col(name).find((r) => r.id === id)
  },
  insert(name, record) {
    const row = { id: uid(name.slice(0, 3)), createdAt: Date.now(), ...record }
    state[name] = [row, ...col(name)]
    commit()
    return row
  },
  update(name, id, patch) {
    state[name] = col(name).map((r) =>
      r.id === id ? { ...r, ...patch, updatedAt: Date.now() } : r,
    )
    commit()
    return db.get(name, id)
  },
  remove(name, id) {
    state[name] = col(name).filter((r) => r.id !== id)
    commit()
  },
  // settings is a singleton object, not a list
  settings() {
    return state.settings
  },
  saveSettings(patch) {
    state.settings = { ...state.settings, ...patch }
    commit()
    return state.settings
  },
  // Factory reset: empties products, customers and transactions — no sample
  // data is restored. Store settings are kept, and the current shop type's
  // categories remain so the register stays usable.
  reset() {
    state = {
      products: [],
      categories: getShopType(state.settings.shopType || 'cafe').categories.map((c) => ({ ...c })),
      customers: [],
      transactions: [],
      settings: { ...state.settings },
    }
    commit()
  },
  // Switch the store type: replaces categories + products with that shop's
  // preset catalog. Customers, transactions and other settings are kept.
  applyShopType(typeId) {
    const preset = getShopType(typeId)
    state.categories = preset.categories.map((c) => ({ ...c }))
    state.products = preset.products()
    state.settings = { ...state.settings, shopType: preset.id }
    commit()
    return preset
  },
  export() {
    return JSON.stringify(state, null, 2)
  },
}

// ── seed data ────────────────────────────────────────────────────────────────
function seed() {
  const defaultShop = getShopType('cafe')
  const categories = defaultShop.categories.map((c) => ({ ...c }))
  const products = defaultShop.products()

  const customers = [
    { id: uid('cus'), name: 'Walk-in Customer', email: '', phone: '', points: 0, spent: 0, createdAt: Date.now() },
    { id: uid('cus'), name: 'Ava Bennett', email: 'ava@example.com', phone: '555-0142', points: 240, spent: 312.5, createdAt: Date.now() },
    { id: uid('cus'), name: 'Liam Carter', email: 'liam@example.com', phone: '555-0188', points: 90, spent: 128.0, createdAt: Date.now() },
    { id: uid('cus'), name: 'Noah Diaz', email: 'noah@example.com', phone: '555-0119', points: 415, spent: 540.25, createdAt: Date.now() },
  ]

  const settings = {
    storeName: 'Nova Café',
    shopType: 'cafe',
    address: '21 Aurora Street, Neo District',
    phone: '555-0100',
    currency: 'USD',
    currencySymbol: '$',
    taxRate: 8.5,
    taxInclusive: false,
    receiptFooter: 'Thank you for visiting Nova Café — see you soon!',
    cashier: 'Alex Rivera',
    lowStockThreshold: 10,
    ...SETTINGS_DEFAULTS,
  }

  // a few historical transactions for the dashboard/reports to look alive
  const transactions = seedTransactions(products, customers)

  return { products, categories, customers, transactions, settings }
}

function seedTransactions(products, customers) {
  const txns = []
  const now = new Date()
  const methods = ['cash', 'card', 'card', 'card', 'wallet']
  for (let d = 13; d >= 0; d--) {
    const day = new Date(now)
    day.setDate(now.getDate() - d)
    const orders = 6 + Math.floor(Math.random() * 12)
    for (let o = 0; o < orders; o++) {
      const itemCount = 1 + Math.floor(Math.random() * 4)
      const items = []
      for (let i = 0; i < itemCount; i++) {
        const p = products[Math.floor(Math.random() * products.length)]
        const qty = 1 + Math.floor(Math.random() * 2)
        const existing = items.find((it) => it.productId === p.id)
        if (existing) existing.qty += qty
        else items.push({ productId: p.id, name: p.name, emoji: p.emoji, price: p.price, cost: p.cost, qty })
      }
      const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0)
      const tax = subtotal * 0.085
      const total = subtotal + tax
      const ts = new Date(day)
      ts.setHours(7 + Math.floor(Math.random() * 12), Math.floor(Math.random() * 60))
      const customer = customers[Math.floor(Math.random() * customers.length)]
      txns.push({
        id: uid('txn'),
        number: '',
        items,
        subtotal,
        discount: 0,
        tax,
        total,
        method: methods[Math.floor(Math.random() * methods.length)],
        tendered: total,
        change: 0,
        customerId: customer.id,
        customerName: customer.name,
        status: 'completed',
        createdAt: ts.getTime(),
      })
    }
  }
  // assign human-friendly numbers in chronological order
  txns
    .sort((a, b) => a.createdAt - b.createdAt)
    .forEach((t, i) => (t.number = `INV-${String(1000 + i)}`))
  return txns.sort((a, b) => b.createdAt - a.createdAt)
}
