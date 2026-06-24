import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  Tag,
  UserRound,
  CreditCard,
  Banknote,
  Wallet,
  X,
  Cpu,
} from 'lucide-react'
import { db, useCollection, useSettings } from '../store/useDB'
import { useCart, cartActions, computeTotals } from '../store/useCart'
import { toast } from '../store/useToast'
import { useLicense } from '../store/useLicense'
import { money } from '../utils/format'
import { Badge, Empty } from '../components/ui'
import Modal from '../components/Modal'
import Receipt from '../components/Receipt'
import SmartCheckoutPanel from '../components/SmartCheckoutPanel'

export default function Register({ onActivate }) {
  const products = useCollection('products')
  const categories = useCollection('categories')
  const customers = useCollection('customers')
  const settings = useSettings()
  const cart = useCart()
  const { isLimited } = useLicense()

  // Checkout is blocked once the trial expires — route to activation instead.
  function openCheckout() {
    if (isLimited) {
      toast('Activate Nova POS to take payments', 'warning')
      onActivate?.()
      return
    }
    setPayOpen(true)
  }

  const [query, setQuery] = useState('')
  const [activeCat, setActiveCat] = useState('all')
  const [payOpen, setPayOpen] = useState(false)
  const [smartOpen, setSmartOpen] = useState(false)
  const [lastReceipt, setLastReceipt] = useState(null)
  const searchRef = useRef(null)

  const totals = useMemo(() => computeTotals(cart, settings.taxRate), [cart, settings.taxRate])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter((p) => {
      const catOk = activeCat === 'all' || p.categoryId === activeCat
      const qOk =
        !q || p.name.toLowerCase().includes(q) || (p.barcode || '').includes(q)
      return catOk && qOk
    })
  }, [products, query, activeCat])

  function handleBarcodeEnter(e) {
    if (e.key !== 'Enter') return
    const q = query.trim()
    if (!q) return
    const exact = products.find((p) => p.barcode === q)
    const match = exact || filtered[0]
    if (match) {
      addToCart(match)
      setQuery('') // ready for the next item; box keeps focus
    } else {
      toast(`No product matching “${q}”`, 'warning')
    }
  }

  function addToCart(p) {
    if (p.stock <= 0) return toast(`${p.name} is out of stock`, 'warning')
    const inCart = cart.items.find((i) => i.productId === p.id)?.qty || 0
    if (inCart >= p.stock) return toast(`Only ${p.stock} ${p.name} in stock`, 'warning')
    cartActions.add(p)
  }

  // ── Type-to-search ─────────────────────────────────────────────────────────
  // Typing any character (incl. barcode-scanner bursts) jumps focus into the
  // search box so the keystroke lands there — then Enter adds the match. Space
  // is excluded: it's reserved for the Charge button.
  useEffect(() => {
    if (payOpen || smartOpen || lastReceipt) return
    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key.length !== 1 || e.key === ' ') return // printable, non-space only
      const tag = document.activeElement?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      searchRef.current?.focus() // char flows into the now-focused input
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [payOpen, smartOpen, lastReceipt])

  // ── Space → Charge (open payment) ──────────────────────────────────────────
  // Space charges from anywhere on the register, including when the search box
  // is focused but empty. While composing a multi-word name (search has text),
  // Space types a literal space instead. Other inputs are never hijacked.
  useEffect(() => {
    if (payOpen || smartOpen || lastReceipt) return
    function onKey(e) {
      if (e.key !== ' ' && e.code !== 'Space') return
      const el = document.activeElement
      if (el === searchRef.current && query.trim() !== '') return // typing a name
      if (el?.tagName === 'TEXTAREA' || el?.tagName === 'SELECT') return
      if (el?.tagName === 'INPUT' && el !== searchRef.current) return // e.g. discount
      if (cart.items.length === 0) return
      e.preventDefault()
      openCheckout()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [payOpen, smartOpen, lastReceipt, cart.items.length, query, isLimited])

  // ── Space / Enter → New order (dismiss the receipt) ────────────────────────
  useEffect(() => {
    if (!lastReceipt) return
    function onKey(e) {
      if (e.key === ' ' || e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault()
        setLastReceipt(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lastReceipt])

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-[1fr_400px]">
      {/* ── Product catalog ─────────────────────────────────────────── */}
      <section className="flex flex-col p-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleBarcodeEnter}
              placeholder="Type to search · Enter to add · Space to charge"
              className="input pl-11"
            />
          </div>
          <button onClick={() => setSmartOpen(true)} className="btn-primary shrink-0" title="Smart checkout table">
            <Cpu size={18} /> Smart Table
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          <CatPill active={activeCat === 'all'} onClick={() => setActiveCat('all')} label="All" />
          {categories.map((c) => (
            <CatPill
              key={c.id}
              active={activeCat === c.id}
              onClick={() => setActiveCat(c.id)}
              label={c.name}
              color={c.color}
            />
          ))}
        </div>

        <div className="grid flex-1 auto-rows-min grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {filtered.map((p) => {
            const low = p.stock <= settings.lowStockThreshold
            return (
              <button
                key={p.id}
                onClick={() => addToCart(p)}
                disabled={p.stock <= 0}
                className="card group relative flex flex-col items-start gap-2 p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-glow disabled:opacity-50"
              >
                <div className="flex w-full items-start justify-between">
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-slate-50 text-2xl">
                    {p.emoji || '🛍️'}
                  </span>
                  {p.stock <= 0 ? (
                    <Badge tone="rose">Out</Badge>
                  ) : low ? (
                    <Badge tone="amber">{p.stock} left</Badge>
                  ) : null}
                </div>
                <p className="line-clamp-2 text-sm font-semibold leading-tight text-slate-700">{p.name}</p>
                <div className="mt-auto flex w-full items-center justify-between">
                  <span className="font-display text-base font-bold text-brand-600">{money(p.price)}</span>
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-50 text-brand-600 opacity-0 transition group-hover:opacity-100">
                    <Plus size={16} />
                  </span>
                </div>
              </button>
            )
          })}
          {filtered.length === 0 && (
            <div className="col-span-full">
              <Empty icon={Search} title="No products found" hint="Try a different search or category." />
            </div>
          )}
        </div>
      </section>

      {/* ── Cart ────────────────────────────────────────────────────── */}
      <aside className="flex flex-col border-l border-slate-200 bg-white">
        <CartHeader count={totals.count} />
        <CustomerSelect cart={cart} customers={customers} />

        <div className="flex-1 overflow-y-auto px-4">
          {cart.items.length === 0 ? (
            <div className="grid h-full place-items-center">
              <Empty icon={ShoppingCart} title="Cart is empty" hint="Tap products to add them to the order." />
            </div>
          ) : (
            <ul className="space-y-2 py-3">
              {cart.items.map((i) => (
                <CartRow key={i.productId} item={i} />
              ))}
            </ul>
          )}
        </div>

        <CartFooter
          cart={cart}
          totals={totals}
          settings={settings}
          onCheckout={openCheckout}
        />
      </aside>

      {payOpen && (
        <PaymentModal
          open={payOpen}
          onClose={() => setPayOpen(false)}
          cart={cart}
          totals={totals}
          settings={settings}
          customers={customers}
          onComplete={(receipt) => {
            setPayOpen(false)
            setLastReceipt(receipt)
          }}
        />
      )}

      {smartOpen && <SmartCheckoutPanel open={smartOpen} onClose={() => setSmartOpen(false)} />}

      {lastReceipt && (
        <Modal open onClose={() => setLastReceipt(null)} title="Payment complete" size="sm">
          <Receipt txn={lastReceipt} settings={settings} />
          <button className="btn-primary mt-4 w-full" onClick={() => setLastReceipt(null)}>
            New order <Kbd dark>Space</Kbd>
          </button>
        </Modal>
      )}
    </div>
  )
}

function CatPill({ active, onClick, label, color }) {
  return (
    <button
      onClick={onClick}
      className={
        'flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ' +
        (active
          ? 'border-brand-500 bg-brand-600 text-white shadow-glow'
          : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-600')
      }
    >
      {color && <span className="h-2 w-2 rounded-full" style={{ background: active ? '#fff' : color }} />}
      {label}
    </button>
  )
}

function CartHeader({ count }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
      <div className="flex items-center gap-2">
        <ShoppingCart size={18} className="text-brand-600" />
        <h2 className="font-display text-lg font-bold text-slate-800">Current Order</h2>
      </div>
      <div className="flex items-center gap-2">
        <Badge tone="brand">{count} items</Badge>
        {count > 0 && (
          <button
            onClick={() => cartActions.clear()}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"
            title="Clear cart"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
    </div>
  )
}

function CustomerSelect({ cart, customers }) {
  return (
    <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3">
      <UserRound size={16} className="text-slate-400" />
      <select
        value={cart.customerId || ''}
        onChange={(e) => cartActions.setCustomer(e.target.value || null)}
        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-medium text-slate-700 outline-none focus:border-brand-400"
      >
        <option value="">Walk-in (no customer)</option>
        {customers
          .filter((c) => c.name !== 'Walk-in Customer')
          .map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.points} pts
            </option>
          ))}
      </select>
    </div>
  )
}

function CartRow({ item }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-2.5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-50 text-xl">
        {item.emoji || '🛍️'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-700">{item.name}</p>
        <p className="text-xs text-slate-400">{money(item.price)} each</p>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => cartActions.setQty(item.productId, item.qty - 1)}
          className="grid h-7 w-7 place-items-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
        >
          <Minus size={14} />
        </button>
        <span className="w-6 text-center text-sm font-bold text-slate-700">{item.qty}</span>
        <button
          onClick={() => cartActions.setQty(item.productId, item.qty + 1)}
          className="grid h-7 w-7 place-items-center rounded-lg bg-brand-50 text-brand-600 hover:bg-brand-100"
        >
          <Plus size={14} />
        </button>
      </div>
      <span className="w-16 text-right text-sm font-bold text-slate-800">
        {money(item.price * item.qty)}
      </span>
    </li>
  )
}

function CartFooter({ cart, totals, settings, onCheckout }) {
  const [showDiscount, setShowDiscount] = useState(false)
  const discountRef = useRef(null)

  // Ctrl+D (or ⌘D) opens the discount form and focuses the amount field.
  useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'd' || e.key === 'D')) {
        e.preventDefault()
        setShowDiscount(true)
        setTimeout(() => discountRef.current?.focus(), 0)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4">
      {showDiscount && (
        <div className="mb-3 flex items-center gap-2 rounded-xl bg-white p-2">
          <select
            value={cart.discountType}
            onChange={(e) => cartActions.setDiscount(e.target.value, cart.discountValue)}
            className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
          >
            <option value="amount">{settings.currencySymbol}</option>
            <option value="percent">%</option>
          </select>
          <input
            ref={discountRef}
            type="number"
            min="0"
            value={cart.discountValue || ''}
            onChange={(e) => cartActions.setDiscount(cart.discountType, e.target.value)}
            placeholder="Discount"
            className="input py-1.5"
          />
          <button
            onClick={() => {
              cartActions.setDiscount('amount', 0)
              setShowDiscount(false)
            }}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="space-y-1.5 text-sm">
        <Row label="Subtotal" value={money(totals.subtotal)} />
        {totals.discount > 0 && (
          <Row label="Discount" value={`– ${money(totals.discount)}`} tone="text-emerald-600" />
        )}
        <Row label={`Tax (${settings.taxRate}%)`} value={money(totals.tax)} />
        <div className="my-2 border-t border-dashed border-slate-200" />
        <div className="flex items-center justify-between">
          <span className="font-display text-base font-bold text-slate-800">Total</span>
          <span className="font-display text-2xl font-extrabold text-brand-600">{money(totals.total)}</span>
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        {!showDiscount && (
          <button
            onClick={() => setShowDiscount(true)}
            className="btn-ghost shrink-0"
            title="Add discount (Ctrl+D)"
          >
            <Tag size={16} />
          </button>
        )}
        <button
          onClick={onCheckout}
          disabled={cart.items.length === 0}
          className="btn-primary flex-1 text-base"
        >
          <CreditCard size={18} /> Charge {money(totals.total)} <Kbd dark>Space</Kbd>
        </button>
      </div>
    </div>
  )
}

function Row({ label, value, tone }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-500">{label}</span>
      <span className={'font-semibold ' + (tone || 'text-slate-700')}>{value}</span>
    </div>
  )
}

// ── Payment modal ──────────────────────────────────────────────────────────
const METHODS = [
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
]
const QUICK = [5, 10, 20, 50, 100]

function PaymentModal({ open, onClose, cart, totals, settings, customers, onComplete }) {
  const [method, setMethod] = useState('cash') // default to cash
  const [tendered, setTendered] = useState('')
  const cashInputRef = useRef(null)
  const tenderedNum = Number(tendered) || 0
  const change = Math.max(0, tenderedNum - totals.total)
  const enough = method !== 'cash' || tenderedNum >= totals.total

  // Auto-focus the amount box whenever the cash option is shown.
  useEffect(() => {
    if (method === 'cash') cashInputRef.current?.focus()
  }, [method])

  // Keyboard: ←/→ switch payment method · Space/Enter confirm.
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        const idx = METHODS.findIndex((x) => x.id === method)
        const next =
          e.key === 'ArrowRight'
            ? (idx + 1) % METHODS.length
            : (idx - 1 + METHODS.length) % METHODS.length
        setMethod(METHODS[next].id)
      } else if (e.key === ' ' || e.code === 'Space' || e.key === 'Enter') {
        // Let a focused button handle its own activation; otherwise confirm.
        if (document.activeElement?.tagName === 'BUTTON') return
        e.preventDefault()
        finalize()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [method, tendered, totals.total])

  function finalize() {
    if (!enough) return toast('Insufficient cash tendered', 'error')

    // decrement stock
    cart.items.forEach((i) => {
      const prod = db.get('products', i.productId)
      if (prod) db.update('products', prod.id, { stock: Math.max(0, prod.stock - i.qty) })
    })

    const customer = cart.customerId ? db.get('customers', cart.customerId) : null
    const number = `INV-${1000 + db.all('transactions').length}`
    const txn = db.insert('transactions', {
      number,
      items: cart.items,
      subtotal: totals.subtotal,
      discount: totals.discount,
      tax: totals.tax,
      total: totals.total,
      method,
      tendered: method === 'cash' ? tenderedNum : totals.total,
      change: method === 'cash' ? change : 0,
      customerId: customer?.id || null,
      customerName: customer?.name || 'Walk-in',
      status: 'completed',
    })

    if (customer) {
      db.update('customers', customer.id, {
        points: customer.points + Math.round(totals.total),
        spent: customer.spent + totals.total,
      })
    }

    cartActions.clear()
    toast(`Payment received · ${number}`, 'success')
    onComplete(txn)
  }

  return (
    <Modal open={open} onClose={onClose} title="Take Payment" subtitle={`Amount due ${money(totals.total)}`} size="sm">
      <div className="grid grid-cols-3 gap-2">
        {METHODS.map((m) => (
          <button
            key={m.id}
            onClick={() => setMethod(m.id)}
            className={
              'flex flex-col items-center gap-2 rounded-xl border-2 px-2 py-4 text-sm font-semibold transition ' +
              (method === m.id
                ? 'border-brand-500 bg-brand-50 text-brand-700'
                : 'border-slate-200 text-slate-500 hover:border-slate-300')
            }
          >
            <m.icon size={22} />
            {m.label}
          </button>
        ))}
      </div>

      <p className="mt-2 text-center text-xs text-slate-400">
        <Kbd>←</Kbd> <Kbd>→</Kbd> switch method · <Kbd>Space</Kbd> to confirm
      </p>

      {method === 'cash' && (
        <div className="mt-5">
          <label className="label">Amount tendered</label>
          <input
            ref={cashInputRef}
            type="number"
            value={tendered}
            onChange={(e) => setTendered(e.target.value)}
            placeholder={totals.total.toFixed(2)}
            className="input text-lg font-bold"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <button onClick={() => setTendered(totals.total.toFixed(2))} className="btn-soft px-3 py-1.5 text-xs">
              Exact
            </button>
            {QUICK.filter((q) => q >= totals.total).slice(0, 4).map((q) => (
              <button key={q} onClick={() => setTendered(String(q))} className="btn-ghost px-3 py-1.5 text-xs">
                {settings.currencySymbol}{q}
              </button>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
            <span className="text-sm font-semibold text-slate-500">Change due</span>
            <span className="font-display text-xl font-bold text-emerald-600">{money(change)}</span>
          </div>
        </div>
      )}

      {method !== 'cash' && (
        <div className="mt-5 grid place-items-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 py-8 text-center">
          <CreditCard className="mb-2 text-brand-500" size={28} />
          <p className="text-sm font-semibold text-slate-600">Awaiting {method} terminal…</p>
          <p className="text-xs text-slate-400">Simulated — press confirm to approve</p>
        </div>
      )}

      <button onClick={finalize} disabled={!enough} className="btn-primary mt-5 w-full text-base">
        Confirm {money(totals.total)} <Kbd dark>Space</Kbd>
      </button>
    </Modal>
  )
}

function Kbd({ children, dark }) {
  return (
    <kbd
      className={
        'inline-flex min-w-[1.4rem] items-center justify-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ' +
        (dark
          ? 'border-white/25 bg-white/15 text-white'
          : 'border-slate-200 bg-slate-100 text-slate-500')
      }
    >
      {children}
    </kbd>
  )
}
