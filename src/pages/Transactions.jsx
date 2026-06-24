import { useMemo, useState } from 'react'
import { Search, ReceiptText, Eye, RotateCcw, Banknote, CreditCard, Wallet } from 'lucide-react'
import { db, useCollection, useSettings } from '../store/useDB'
import { toast } from '../store/useToast'
import { money, dateTime, isSameDay } from '../utils/format'
import { PageHeader, Badge, Empty } from '../components/ui'
import Modal from '../components/Modal'
import Receipt from '../components/Receipt'

const METHOD_ICON = { cash: Banknote, card: CreditCard, wallet: Wallet }

export default function Transactions() {
  const transactions = useCollection('transactions')
  const settings = useSettings()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all') // all | today | refunded
  const [viewing, setViewing] = useState(null)
  const [refundTarget, setRefundTarget] = useState(null)

  const filtered = useMemo(() => {
    const q = query.toLowerCase()
    return transactions.filter((t) => {
      const qOk = !q || t.number.toLowerCase().includes(q) || t.customerName.toLowerCase().includes(q)
      const fOk =
        filter === 'all' ||
        (filter === 'today' && isSameDay(t.createdAt)) ||
        (filter === 'refunded' && t.status === 'refunded')
      return qOk && fOk
    })
  }, [transactions, query, filter])

  return (
    <div className="p-6">
      <PageHeader title="Transactions" subtitle="Every order, receipt and refund in one place." />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search invoice or customer…" className="input pl-11" />
        </div>
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {[
            { id: 'all', label: 'All' },
            { id: 'today', label: 'Today' },
            { id: 'refunded', label: 'Refunded' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={
                'rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ' +
                (filter === f.id ? 'bg-white text-brand-600 shadow-soft' : 'text-slate-500 hover:text-slate-700')
              }
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                <th className="px-5 py-3">Invoice</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3 text-center">Items</th>
                <th className="px-5 py-3">Method</th>
                <th className="px-5 py-3 text-right">Total</th>
                <th className="px-5 py-3 text-center">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 200).map((t) => {
                const Icon = METHOD_ICON[t.method] || CreditCard
                const items = t.items.reduce((s, i) => s + i.qty, 0)
                return (
                  <tr key={t.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                    <td className="px-5 py-3 font-semibold text-slate-700">{t.number}</td>
                    <td className="px-5 py-3 text-slate-500">{dateTime(t.createdAt)}</td>
                    <td className="px-5 py-3 text-slate-600">{t.customerName}</td>
                    <td className="px-5 py-3 text-center text-slate-500">{items}</td>
                    <td className="px-5 py-3">
                      <span className="flex items-center gap-1.5 capitalize text-slate-600">
                        <Icon size={15} className="text-slate-400" /> {t.method}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right font-display font-bold text-slate-800">{money(t.total)}</td>
                    <td className="px-5 py-3 text-center">
                      {t.status === 'refunded' ? <Badge tone="rose">Refunded</Badge> : <Badge tone="green">Completed</Badge>}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => setViewing(t)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-brand-50 hover:text-brand-600" title="View receipt">
                          <Eye size={15} />
                        </button>
                        {t.status !== 'refunded' && (
                          <button onClick={() => setRefundTarget(t)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-amber-50 hover:text-amber-600" title="Refund">
                            <RotateCcw size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <Empty icon={ReceiptText} title="No transactions" hint="Completed sales will appear here." />}
      </div>

      {viewing && (
        <Modal open onClose={() => setViewing(null)} title={`Receipt · ${viewing.number}`} size="sm">
          <Receipt txn={viewing} settings={settings} />
        </Modal>
      )}

      {refundTarget && (
        <Modal
          open
          onClose={() => setRefundTarget(null)}
          title="Refund order?"
          size="sm"
          footer={
            <>
              <button className="btn-ghost" onClick={() => setRefundTarget(null)}>
                Cancel
              </button>
              <button
                className="btn bg-amber-500 text-white hover:bg-amber-600"
                onClick={() => {
                  // restock items
                  refundTarget.items.forEach((i) => {
                    const p = db.get('products', i.productId)
                    if (p) db.update('products', p.id, { stock: p.stock + i.qty })
                  })
                  db.update('transactions', refundTarget.id, { status: 'refunded' })
                  toast(`${refundTarget.number} refunded`, 'info')
                  setRefundTarget(null)
                }}
              >
                Confirm refund
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            Refund <b>{money(refundTarget.total)}</b> for <b>{refundTarget.number}</b> and return items to stock?
          </p>
        </Modal>
      )}
    </div>
  )
}
