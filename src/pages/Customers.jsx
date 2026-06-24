import { useMemo, useState } from 'react'
import { Plus, Search, Pencil, Trash2, Users, Star, Mail, Phone } from 'lucide-react'
import { db, useCollection } from '../store/useDB'
import { toast } from '../store/useToast'
import { money } from '../utils/format'
import { PageHeader, Badge, Empty, StatCard } from '../components/ui'
import Modal from '../components/Modal'

export default function Customers() {
  const customers = useCollection('customers')
  const transactions = useCollection('transactions')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const visible = customers.filter((c) => c.name !== 'Walk-in Customer')
  const filtered = useMemo(() => {
    const q = query.toLowerCase()
    return visible.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || (c.email || '').toLowerCase().includes(q),
    )
  }, [visible, query])

  const ordersByCustomer = useMemo(() => {
    const map = {}
    transactions.forEach((t) => {
      if (t.customerId) map[t.customerId] = (map[t.customerId] || 0) + 1
    })
    return map
  }, [transactions])

  const totals = useMemo(
    () => ({
      count: visible.length,
      points: visible.reduce((s, c) => s + c.points, 0),
      spent: visible.reduce((s, c) => s + c.spent, 0),
    }),
    [visible],
  )

  return (
    <div className="p-6">
      <PageHeader
        title="Customers"
        subtitle="Loyalty members and their purchase history."
        actions={
          <button className="btn-primary" onClick={() => setEditing({})}>
            <Plus size={18} /> Add customer
          </button>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard icon={Users} label="Members" value={totals.count} tone="brand" />
        <StatCard icon={Star} label="Loyalty points" value={totals.points.toLocaleString()} tone="amber" />
        <StatCard icon={Users} label="Lifetime spend" value={money(totals.spent)} tone="emerald" />
      </div>

      <div className="relative mb-4 max-w-xs">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search customers…" className="input pl-11" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((c) => (
          <div key={c.id} className="card group p-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 font-display text-lg font-bold text-white">
                  {c.name.charAt(0)}
                </div>
                <div>
                  <p className="font-semibold text-slate-800">{c.name}</p>
                  <Badge tone="amber">
                    <Star size={12} /> {c.points} pts
                  </Badge>
                </div>
              </div>
              <div className="flex gap-1 opacity-0 transition group-hover:opacity-100">
                <button onClick={() => setEditing(c)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-brand-50 hover:text-brand-600">
                  <Pencil size={15} />
                </button>
                <button onClick={() => setConfirmDelete(c)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-500">
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
            <div className="mt-4 space-y-1.5 text-sm text-slate-500">
              {c.email && (
                <p className="flex items-center gap-2">
                  <Mail size={14} className="text-slate-400" /> {c.email}
                </p>
              )}
              {c.phone && (
                <p className="flex items-center gap-2">
                  <Phone size={14} className="text-slate-400" /> {c.phone}
                </p>
              )}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
              <span className="text-slate-400">{ordersByCustomer[c.id] || 0} orders</span>
              <span className="font-display font-bold text-slate-700">{money(c.spent)}</span>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full">
            <Empty icon={Users} title="No customers yet" hint="Add loyalty members to track their spend and points." />
          </div>
        )}
      </div>

      {editing && <CustomerModal customer={editing} onClose={() => setEditing(null)} />}

      {confirmDelete && (
        <Modal
          open
          onClose={() => setConfirmDelete(null)}
          title="Delete customer?"
          size="sm"
          footer={
            <>
              <button className="btn-ghost" onClick={() => setConfirmDelete(null)}>
                Cancel
              </button>
              <button
                className="btn bg-rose-600 text-white hover:bg-rose-700"
                onClick={() => {
                  db.remove('customers', confirmDelete.id)
                  toast('Customer deleted', 'info')
                  setConfirmDelete(null)
                }}
              >
                Delete
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            Remove <b>{confirmDelete.name}</b> and their loyalty record?
          </p>
        </Modal>
      )}
    </div>
  )
}

function CustomerModal({ customer, onClose }) {
  const isNew = !customer.id
  const [form, setForm] = useState({
    name: customer.name || '',
    email: customer.email || '',
    phone: customer.phone || '',
    points: customer.points ?? 0,
  })
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  function save() {
    if (!form.name.trim()) return toast('Name is required', 'error')
    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      points: Number(form.points) || 0,
    }
    if (isNew) {
      db.insert('customers', { ...payload, spent: 0 })
      toast('Customer added', 'success')
    } else {
      db.update('customers', customer.id, payload)
      toast('Customer updated', 'success')
    }
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? 'Add customer' : 'Edit customer'}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={save}>
            {isNew ? 'Add' : 'Save'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label">Full name</label>
          <input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Jane Doe" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Email</label>
            <input className="input" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="jane@email.com" />
          </div>
          <div>
            <label className="label">Phone</label>
            <input className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="555-0100" />
          </div>
        </div>
        <div>
          <label className="label">Loyalty points</label>
          <input type="number" className="input" value={form.points} onChange={(e) => set('points', e.target.value)} />
        </div>
      </div>
    </Modal>
  )
}
