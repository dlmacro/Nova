// ─────────────────────────────────────────────────────────────────────────────
// Smart Checkout — orchestrator + hardware bridge
//
// Wires the pure logic in services/smartCheckout.js to the live cart, database
// and toast system, and exposes the scanning table several ways to deliver a
// bulk-scan payload into Nova POS:
//
//   1. window.NovaPOS.smartCheckout.submit(payload)      ← direct JS call
//   2. window.dispatchEvent(new CustomEvent('nova:bulk-scan', { detail }))  ← DOM event
//   3. connectScanTable('ws://table.local:8080')         ← live WebSocket feed
//
// All three funnel into handleBulkScan(), which mutates the cart exactly once
// per basket and publishes the result to any subscribed UI.
// ─────────────────────────────────────────────────────────────────────────────
import { useSyncExternalStore } from 'react'
import { db } from '../db/database'
import { cartActions, getCart } from './useCart'
import { toast } from './useToast'
import {
  POS_STATE,
  validateBulkScan,
  estimateBasketWeight,
  reconcileWithScale,
} from '../services/smartCheckout'

// ── reactive store ───────────────────────────────────────────────────────────
let store = { status: POS_STATE.IDLE, lastResult: null, connected: false }
const subs = new Set()
const emit = () => subs.forEach((fn) => fn())
const setStore = (patch) => {
  store = { ...store, ...patch }
  emit()
}

export function useSmartCheckout() {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
    () => store,
  )
}

export function clearSmartResult() {
  setStore({ status: POS_STATE.IDLE, lastResult: null })
}

// ── main entry point ─────────────────────────────────────────────────────────
/**
 * Process a bulk-scan payload from the smart checkout table.
 * @param {object} payload  see services/smartCheckout.js for shape
 * @param {object} [opts]   { scaleWeight?: number }  live scale reading in grams
 * @returns the resolved result object (also published to the store)
 */
export function handleBulkScan(payload, opts = {}) {
  setStore({ status: POS_STATE.PROCESSING })

  const products = db.all('products')
  const cart = getCart()
  const result = validateBulkScan(payload, products, cart)

  // Malformed payload — surface and bail.
  if (!result.valid) {
    const errored = { ...result, reconciliation: null, receivedAt: Date.now() }
    setStore({ status: POS_STATE.ERROR, lastResult: errored })
    toast(result.error || 'Invalid scan payload', 'error')
    return errored
  }

  // (A) Commit the whole basket atomically → one render, totals update once.
  if (result.added.length) cartActions.bulkAdd(result.added)

  // (C) Optional weight reconciliation.
  let reconciliation = null
  let status = result.status
  if (opts.scaleWeight != null && opts.scaleWeight !== '') {
    const expected = estimateBasketWeight(result.added)
    reconciliation = reconcileWithScale(expected, opts.scaleWeight)
    if (reconciliation.state === POS_STATE.DISCREPANCY_DETECTED) status = POS_STATE.DISCREPANCY_DETECTED
  }

  const finalResult = { ...result, status, reconciliation, receivedAt: Date.now() }
  setStore({ status, lastResult: finalResult })

  // ── User feedback ───────────────────────────────────────────────────────
  const addedUnits = result.added.reduce((s, a) => s + a.quantity, 0)
  if (addedUnits) toast(`Added ${addedUnits} item${addedUnits > 1 ? 's' : ''} from scan table`, 'success')
  if (result.unrecognized.length)
    toast(`${result.unrecognized.length} unrecognized item${result.unrecognized.length > 1 ? 's' : ''}`, 'warning')
  if (result.stockIssues.length)
    toast(`${result.stockIssues.length} item${result.stockIssues.length > 1 ? 's' : ''} exceed available stock`, 'error')
  if (status === POS_STATE.DISCREPANCY_DETECTED)
    toast('Weight mismatch — please verify the basket', 'error')

  return finalResult
}

// ── hardware bridge: window API + DOM event ──────────────────────────────────
let bridged = false
export function ensureBridge() {
  if (bridged || typeof window === 'undefined') return
  bridged = true
  window.NovaPOS = window.NovaPOS || {}
  window.NovaPOS.smartCheckout = { submit: handleBulkScan, POS_STATE }
  window.addEventListener('nova:bulk-scan', (e) => handleBulkScan(e.detail))
}
ensureBridge()

// ── optional: live WebSocket feed from the table ─────────────────────────────
let ws = null
export function connectScanTable(url) {
  if (typeof WebSocket === 'undefined' || !url) return () => {}
  try {
    ws?.close()
  } catch {
    /* noop */
  }
  ws = new WebSocket(url)
  ws.onopen = () => {
    setStore({ connected: true })
    toast('Scan table connected', 'success')
  }
  ws.onclose = () => setStore({ connected: false })
  ws.onerror = () => toast('Scan table connection error', 'error')
  ws.onmessage = (ev) => {
    try {
      handleBulkScan(JSON.parse(ev.data))
    } catch {
      toast('Received a malformed payload from the scan table', 'error')
    }
  }
  return () => {
    try {
      ws?.close()
    } catch {
      /* noop */
    }
  }
}

export { POS_STATE }
