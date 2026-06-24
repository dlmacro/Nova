import { useMemo, useState } from 'react'
import { Cpu, Play, Sparkles, CheckCircle2, AlertTriangle, XCircle, Scale, FileJson } from 'lucide-react'
import Modal from './Modal'
import { Badge, Empty } from './ui'
import { money } from '../utils/format'
import { db } from '../store/useDB'
import { handleBulkScan, useSmartCheckout } from '../store/useSmartCheckout'
import { POS_STATE } from '../services/smartCheckout'

const EXAMPLE = {
  scan_id: 'unique-session-12345',
  timestamp: 1771141200,
  items: [
    { identifier: 'SKU-PARACETAMOL-500', quantity: 1 },
    { identifier: 'SKU-VITAMIN-C-1000', quantity: 2 },
    { identifier: 'SKU-HAND-SANITIZER', quantity: 1 },
  ],
}

const STATUS_META = {
  [POS_STATE.READY]: { tone: 'green', icon: CheckCircle2, label: 'Ready' },
  [POS_STATE.PARTIAL]: { tone: 'amber', icon: AlertTriangle, label: 'Partial — review issues' },
  [POS_STATE.UNRECOGNIZED_ITEMS]: { tone: 'rose', icon: XCircle, label: 'Unrecognized items' },
  [POS_STATE.STOCK_SHORTAGE]: { tone: 'rose', icon: XCircle, label: 'Stock shortage' },
  [POS_STATE.DISCREPANCY_DETECTED]: { tone: 'rose', icon: Scale, label: 'Weight discrepancy' },
  [POS_STATE.ERROR]: { tone: 'rose', icon: XCircle, label: 'Invalid payload' },
  [POS_STATE.IDLE]: { tone: 'slate', icon: Cpu, label: 'Idle' },
  [POS_STATE.PROCESSING]: { tone: 'brand', icon: Cpu, label: 'Processing…' },
}

export default function SmartCheckoutPanel({ open, onClose }) {
  const { status, lastResult } = useSmartCheckout()
  const [text, setText] = useState(() => JSON.stringify(EXAMPLE, null, 2))
  const [scaleWeight, setScaleWeight] = useState('')

  // Build a guaranteed-valid basket from real in-stock inventory (uses each
  // product's barcode as the identifier the table would emit).
  function generateFromInventory() {
    const inStock = db.all('products').filter((p) => p.stock > 0)
    const picks = [...inStock].sort(() => Math.random() - 0.5).slice(0, 4)
    const payload = {
      scan_id: `scan-${Date.now()}`,
      timestamp: Math.floor(Date.now() / 1000),
      items: picks.map((p) => ({ identifier: p.barcode, quantity: 1 + Math.floor(Math.random() * 2) })),
    }
    setText(JSON.stringify(payload, null, 2))
  }

  function process() {
    let payload
    try {
      payload = JSON.parse(text)
    } catch {
      return handleBulkScan(null) // surfaces an "invalid payload" toast/state
    }
    handleBulkScan(payload, { scaleWeight: scaleWeight === '' ? null : Number(scaleWeight) })
  }

  const meta = STATUS_META[status] || STATUS_META[POS_STATE.IDLE]

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Smart Checkout Table"
      subtitle="Drop a basket — bulk-add many items in one pass via AI vision / RFID."
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* ── Input / simulator ─────────────────────────────────────────── */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="label mb-0 flex items-center gap-1.5">
              <FileJson size={14} /> Scan payload (JSON)
            </label>
            <div className="flex gap-1.5">
              <button onClick={() => setText(JSON.stringify(EXAMPLE, null, 2))} className="btn-ghost px-2.5 py-1 text-xs">
                Example
              </button>
              <button onClick={generateFromInventory} className="btn-soft px-2.5 py-1 text-xs">
                <Sparkles size={13} /> From inventory
              </button>
            </div>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            rows={12}
            className="input resize-none font-mono text-xs leading-relaxed"
          />
          <div className="mt-3 flex items-end gap-3">
            <div className="flex-1">
              <label className="label flex items-center gap-1.5">
                <Scale size={14} /> Scale reading (g · optional)
              </label>
              <input
                type="number"
                value={scaleWeight}
                onChange={(e) => setScaleWeight(e.target.value)}
                placeholder="e.g. 540"
                className="input"
              />
            </div>
            <button onClick={process} className="btn-primary">
              <Play size={16} /> Process basket
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Hardware can also call <code className="rounded bg-slate-100 px-1">window.NovaPOS.smartCheckout.submit(payload)</code>,
            dispatch a <code className="rounded bg-slate-100 px-1">nova:bulk-scan</code> event, or stream over WebSocket.
          </p>
        </div>

        {/* ── Results ───────────────────────────────────────────────────── */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="label mb-0">Result</span>
            <Badge tone={meta.tone}>
              <meta.icon size={13} /> {meta.label}
            </Badge>
          </div>

          {!lastResult ? (
            <Empty icon={Cpu} title="No scan yet" hint="Process a payload to see resolved items." />
          ) : (
            <div className="space-y-3">
              <ResultBlock
                tone="green"
                icon={CheckCircle2}
                title={`Added to order (${lastResult.added.reduce((s, a) => s + a.quantity, 0)})`}
                empty="No items added"
                rows={lastResult.added.map((a) => ({
                  key: a.product.id,
                  emoji: a.product.emoji,
                  label: a.product.name,
                  meta: `×${a.quantity}`,
                  value: money(a.product.price * a.quantity),
                }))}
              />

              {lastResult.stockIssues.length > 0 && (
                <ResultBlock
                  tone="amber"
                  icon={AlertTriangle}
                  title={`Stock shortage (${lastResult.stockIssues.length})`}
                  rows={lastResult.stockIssues.map((s, idx) => ({
                    key: s.product.id + idx,
                    emoji: s.product.emoji,
                    label: s.product.name,
                    meta: `need ${s.requested}`,
                    value: `${s.available} left`,
                  }))}
                />
              )}

              {lastResult.unrecognized.length > 0 && (
                <ResultBlock
                  tone="rose"
                  icon={XCircle}
                  title={`Unrecognized (${lastResult.unrecognized.length})`}
                  rows={lastResult.unrecognized.map((u, idx) => ({
                    key: u.identifier + idx,
                    emoji: '❓',
                    label: u.identifier,
                    meta: `×${u.quantity}`,
                    value: 'unknown',
                  }))}
                />
              )}

              {lastResult.reconciliation && !lastResult.reconciliation.skipped && (
                <div
                  className={
                    'flex items-center gap-3 rounded-xl border p-3 text-sm ' +
                    (lastResult.reconciliation.ok
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-rose-200 bg-rose-50 text-rose-700')
                  }
                >
                  <Scale size={18} />
                  <div>
                    <p className="font-semibold">
                      {lastResult.reconciliation.ok ? 'Weight verified' : 'Weight discrepancy detected'}
                    </p>
                    <p className="text-xs opacity-80">
                      expected {lastResult.reconciliation.expected}g · scale {lastResult.reconciliation.actual}g · Δ
                      {lastResult.reconciliation.diff}g (±{lastResult.reconciliation.threshold}g)
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}

function ResultBlock({ tone, icon: Icon, title, rows, empty }) {
  const tones = {
    green: 'text-emerald-600',
    amber: 'text-amber-600',
    rose: 'text-rose-600',
  }
  return (
    <div className="rounded-xl border border-slate-100 bg-white p-3">
      <p className={'mb-2 flex items-center gap-1.5 text-sm font-bold ' + tones[tone]}>
        <Icon size={15} /> {title}
      </p>
      {rows.length === 0 ? (
        <p className="text-xs text-slate-400">{empty}</p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-2.5 text-sm">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-slate-50">{r.emoji}</span>
              <span className="min-w-0 flex-1 truncate font-medium text-slate-700">{r.label}</span>
              <span className="text-xs text-slate-400">{r.meta}</span>
              <span className="w-20 text-right font-semibold text-slate-600">{r.value}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
