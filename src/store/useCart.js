import { useSyncExternalStore } from 'react'

// Lightweight external store for the active register cart.
let cart = {
  items: [], // { productId, name, emoji, price, cost, qty }
  customerId: null,
  discountType: 'amount', // 'amount' | 'percent'
  discountValue: 0,
}

const subs = new Set()
const emit = () => subs.forEach((fn) => fn())
const set = (next) => {
  cart = next
  emit()
}

export const cartActions = {
  add(product) {
    const items = [...cart.items]
    const found = items.find((i) => i.productId === product.id)
    if (found) found.qty += 1
    else
      items.push({
        productId: product.id,
        name: product.name,
        emoji: product.emoji,
        price: product.price,
        cost: product.cost,
        qty: 1,
      })
    set({ ...cart, items })
  },
  // Atomically add many line items in ONE state update — used by the smart
  // checkout table so a whole basket merges into the cart with a single
  // re-render (no per-item lag). Accepts [{ product, quantity }].
  bulkAdd(lines) {
    if (!lines || lines.length === 0) return
    const map = new Map(cart.items.map((i) => [i.productId, { ...i }]))
    for (const { product, quantity } of lines) {
      const qty = Math.max(1, Math.floor(Number(quantity) || 1))
      const existing = map.get(product.id)
      if (existing) existing.qty += qty
      else
        map.set(product.id, {
          productId: product.id,
          name: product.name,
          emoji: product.emoji,
          price: product.price,
          cost: product.cost,
          qty,
        })
    }
    set({ ...cart, items: [...map.values()] })
  },
  setQty(productId, qty) {
    if (qty <= 0) return cartActions.remove(productId)
    set({
      ...cart,
      items: cart.items.map((i) => (i.productId === productId ? { ...i, qty } : i)),
    })
  },
  remove(productId) {
    set({ ...cart, items: cart.items.filter((i) => i.productId !== productId) })
  },
  setCustomer(customerId) {
    set({ ...cart, customerId })
  },
  setDiscount(discountType, discountValue) {
    set({ ...cart, discountType, discountValue: Math.max(0, Number(discountValue) || 0) })
  },
  clear() {
    set({ items: [], customerId: null, discountType: 'amount', discountValue: 0 })
  },
}

// Imperative read of the current cart — for non-React callers (e.g. the smart
// checkout bridge) that need the latest cart to validate against.
export function getCart() {
  return cart
}

export function useCart() {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
    () => cart,
  )
}

// Pure helper to compute totals from a cart + tax rate.
export function computeTotals(cart, taxRate) {
  const subtotal = cart.items.reduce((s, i) => s + i.price * i.qty, 0)
  let discount = 0
  if (cart.discountType === 'percent') discount = subtotal * (cart.discountValue / 100)
  else discount = Math.min(cart.discountValue, subtotal)
  const taxed = Math.max(0, subtotal - discount)
  const tax = taxed * (taxRate / 100)
  const total = taxed + tax
  const count = cart.items.reduce((s, i) => s + i.qty, 0)
  return { subtotal, discount, tax, total, count }
}
