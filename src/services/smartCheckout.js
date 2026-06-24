// ─────────────────────────────────────────────────────────────────────────────
// Smart Checkout Table — core logic (framework-agnostic, side-effect free)
//
// This module turns a raw bulk-scan payload (an array of product identifiers
// detected simultaneously by the AI vision / RFID table) into a fully resolved,
// validated result the UI can act on. It performs NO mutation itself — it only
// computes what *should* happen, so it is trivially unit-testable.
//
// Payload shape (from the scanning table hardware):
//   {
//     "scan_id": "unique-session-12345",
//     "timestamp": 1771141200,
//     "items": [
//       { "identifier": "SKU-PARACETAMOL-500", "quantity": 1 },
//       { "identifier": "100002", "quantity": 2 }
//     ]
//   }
// ─────────────────────────────────────────────────────────────────────────────

/** High-level state of the smart-checkout session. */
export const POS_STATE = {
  IDLE: 'IDLE',
  PROCESSING: 'PROCESSING',
  READY: 'READY', // everything resolved & in stock
  PARTIAL: 'PARTIAL', // some items added, some had problems
  UNRECOGNIZED_ITEMS: 'UNRECOGNIZED_ITEMS', // nothing addable; only unknown tags
  STOCK_SHORTAGE: 'STOCK_SHORTAGE', // nothing addable; only stock problems
  DISCREPANCY_DETECTED: 'DISCREPANCY_DETECTED', // scale weight mismatch
  ERROR: 'ERROR', // malformed payload
}

const norm = (v) => String(v ?? '').trim().toLowerCase()

/**
 * Resolve a single scanned identifier to a product.
 * Matching is intentionally flexible so the table can emit barcodes, SKU
 * strings, RFID EPCs or internal ids — map whatever your hardware sends onto
 * the product's `barcode` / `sku` / `id` fields in Inventory.
 *
 * @param {Array} products  current product catalog
 * @param {string} identifier  raw identifier from the scan payload
 * @returns {object|null}
 */
export function findProductByIdentifier(products, identifier) {
  const id = norm(identifier)
  if (!id) return null
  return (
    products.find(
      (p) => norm(p.barcode) === id || norm(p.sku) === id || norm(p.id) === id,
    ) ||
    // last-resort exact name match (helps human-readable SKU demos)
    products.find((p) => norm(p.name) === id) ||
    null
  )
}

/**
 * Validate & resolve a whole bulk-scan payload against the catalog and the
 * current cart. Pure: returns a plan, mutates nothing.
 *
 * Stock is checked cumulatively — quantities already in the cart PLUS earlier
 * lines in this same payload count against available stock, so a basket can't
 * over-commit a product across multiple lines.
 *
 * @returns {{
 *   valid: boolean, error?: string, scanId: string, timestamp: number,
 *   added: Array<{product: object, quantity: number}>,
 *   unrecognized: Array<{identifier: string, quantity: number}>,
 *   stockIssues: Array<{product: object, identifier: string, requested: number, inCart: number, available: number}>,
 *   status: string
 * }}
 */
export function validateBulkScan(payload, products, cart) {
  const base = {
    scanId: payload?.scan_id || `scan-${Date.now()}`,
    timestamp: payload?.timestamp || Math.floor(Date.now() / 1000),
    added: [],
    unrecognized: [],
    stockIssues: [],
  }

  // ── Shape validation ──────────────────────────────────────────────────────
  if (!payload || !Array.isArray(payload.items)) {
    return { ...base, valid: false, status: POS_STATE.ERROR, error: 'Invalid payload: "items" must be an array.' }
  }
  if (payload.items.length === 0) {
    return { ...base, valid: true, status: POS_STATE.READY }
  }

  const cartQty = (pid) => cart.items.find((i) => i.productId === pid)?.qty || 0
  const running = {} // productId -> qty committed so far within THIS payload

  for (const raw of payload.items) {
    const identifier = raw?.identifier ?? raw?.sku ?? raw?.id ?? raw?.barcode
    const quantity = Math.max(1, Math.floor(Number(raw?.quantity) || 1))
    const product = findProductByIdentifier(products, identifier)

    // (B) Unrecognized item — RFID/SKU not in inventory.
    if (!product) {
      base.unrecognized.push({ identifier: identifier ?? '(empty)', quantity })
      continue
    }

    // (B) Stock validation — cumulative against cart + earlier scan lines.
    const committed = cartQty(product.id) + (running[product.id] || 0)
    const available = Math.max(0, product.stock - committed)
    if (quantity > available) {
      base.stockIssues.push({ product, identifier, requested: quantity, inCart: committed, available })
      continue
    }

    running[product.id] = committed - cartQty(product.id) + quantity
    const line = base.added.find((a) => a.product.id === product.id)
    if (line) line.quantity += quantity
    else base.added.push({ product, quantity })
  }

  // ── Derive status ─────────────────────────────────────────────────────────
  const hasIssues = base.unrecognized.length > 0 || base.stockIssues.length > 0
  let status = POS_STATE.READY
  if (hasIssues) {
    if (base.added.length > 0) status = POS_STATE.PARTIAL
    else if (base.stockIssues.length > 0 && base.unrecognized.length === 0) status = POS_STATE.STOCK_SHORTAGE
    else status = POS_STATE.UNRECOGNIZED_ITEMS
  }

  return { ...base, valid: true, status }
}

// ─────────────────────────────────────────────────────────────────────────────
// (C) Weight / discrepancy reconciliation layer (optional stub)
//
// Each product can carry an optional `weight` (grams) in Inventory metadata.
// We sum the expected weight of the resolved basket and compare it to the
// physical scale reading on the table. A mismatch beyond the threshold means
// something is on the table that wasn't scanned (or vice-versa) → flag it.
// ─────────────────────────────────────────────────────────────────────────────

/** Expected basket weight in grams from resolved line items. */
export function estimateBasketWeight(addedLines) {
  return addedLines.reduce((sum, { product, quantity }) => sum + (Number(product.weight) || 0) * quantity, 0)
}

/**
 * Compare expected vs. actual table weight.
 * @param {number} scannedItemsTotalWeight  expected grams (from estimateBasketWeight)
 * @param {number} actualTableWeight         live scale reading in grams
 * @param {number} threshold                 tolerance in grams (default ±5g)
 */
export function reconcileWithScale(scannedItemsTotalWeight, actualTableWeight, threshold = 5) {
  const expected = Number(scannedItemsTotalWeight) || 0
  const actual = Number(actualTableWeight)

  // No scale reading supplied → skip reconciliation gracefully.
  if (!Number.isFinite(actual)) {
    return { ok: true, skipped: true, expected, actual: null, diff: 0, threshold, state: null }
  }

  const diff = Math.abs(expected - actual)
  const ok = diff <= threshold
  return {
    ok,
    skipped: false,
    expected,
    actual,
    diff,
    threshold,
    state: ok ? null : POS_STATE.DISCREPANCY_DETECTED,
  }
}
