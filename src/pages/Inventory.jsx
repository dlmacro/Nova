import { useMemo, useState } from 'react'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Package,
  AlertTriangle,
  Boxes,
  DollarSign,
} from 'lucide-react'
import { db, useCollection, useSettings } from '../store/useDB'
import { toast } from '../store/useToast'
import { useLicense } from '../store/useLicense'
import { money } from '../utils/format'
import { PageHeader, Badge, Empty, StatCard } from '../components/ui'
import Modal from '../components/Modal'

const EMOJIS = ['☕', '🥛', '🍫', '🥐', '🧁', '🌀', '🧊', '🍋', '💧', '🥑', '🥪', '🥗', '🥯', '🍵', '🫘', '🥤', '🛍️', '🍰', '🍪', '🥧']

export default function Inventory({ onActivate }) {
  const products = useCollection('products')
  const categories = useCollection('categories')
  const settings = useSettings()
  const { isLimited } = useLicense()
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState('all')
  const [editing, setEditing] = useState(null) // product or {} for new
  const [confirmDelete, setConfirmDelete] = useState(null)

  const filtered = useMemo(() => {
    const q = query.toLowerCase()
    return products.filter(
      (p) =>
        (cat === 'all' || p.categoryId === cat) &&
        (!q || p.name.toLowerCase().includes(q) || (p.barcode || '').includes(q)),
    )
  }, [products, query, cat])

  const stats = useMemo(() => {
    const stockUnits = products.reduce((s, p) => s + p.stock, 0)
    const stockValue = products.reduce((s, p) => s + p.stock * p.cost, 0)
    const lowStock = products.filter((p) => p.stock <= settings.lowStockThreshold).length
    return { stockUnits, stockValue, lowStock, skus: products.length }
  }, [products, settings.lowStockThreshold])

  const catName = (id) => categories.find((c) => c.id === id)?.name || '—'

  return (
    <div className="p-6">
      <PageHeader
        title="Inventory"
        subtitle="Manage products, pricing and stock levels."
        actions={
          <button
            className="btn-primary"
            onClick={() => (isLimited ? onActivate?.() : setEditing({}))}
            title={isLimited ? 'Activate to add products' : undefined}
          >
            <Plus size={18} /> Add product
          </button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Boxes} label="Products" value={stats.skus} tone="brand" />
        <StatCard icon={Package} label="Units in stock" value={stats.stockUnits} tone="cyan" />
        <StatCard icon={DollarSign} label="Stock value" value={money(stats.stockValue)} tone="emerald" />
        <StatCard icon={AlertTriangle} label="Low stock" value={stats.lowStock} tone="amber" />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products…"
            className="input pl-11"
          />
        </div>
        <select value={cat} onChange={(e) => setCat(e.target.value)} className="input max-w-[180px]">
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3 text-right">Cost</th>
                <th className="px-5 py-3 text-right">Price</th>
                <th className="px-5 py-3 text-right">Margin</th>
                <th className="px-5 py-3 text-center">Stock</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const margin = p.price > 0 ? ((p.price - p.cost) / p.price) * 100 : 0
                const low = p.stock <= settings.lowStockThreshold
                return (
                  <tr key={p.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-50 text-lg">{p.emoji}</span>
                        <div>
                          <p className="font-semibold text-slate-700">{p.name}</p>
                          <p className="text-xs text-slate-400">#{p.barcode || '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-slate-500">{catName(p.categoryId)}</td>
                    <td className="px-5 py-3 text-right text-slate-500">{money(p.cost)}</td>
                    <td className="px-5 py-3 text-right font-semibold text-slate-700">{money(p.price)}</td>
                    <td className="px-5 py-3 text-right text-slate-500">{margin.toFixed(0)}%</td>
                    <td className="px-5 py-3 text-center">
                      {p.stock <= 0 ? (
                        <Badge tone="rose">Out</Badge>
                      ) : low ? (
                        <Badge tone="amber">{p.stock} low</Badge>
                      ) : (
                        <Badge tone="green">{p.stock}</Badge>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setEditing(p)}
                          disabled={isLimited}
                          className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-brand-50 hover:text-brand-600 disabled:opacity-40 disabled:hover:bg-transparent"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => setConfirmDelete(p)}
                          disabled={isLimited}
                          className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-500 disabled:opacity-40 disabled:hover:bg-transparent"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <Empty icon={Package} title="No products" hint="Add your first product to get started." />}
      </div>

      {editing && (
        <ProductModal
          product={editing}
          categories={categories}
          onClose={() => setEditing(null)}
        />
      )}

      {confirmDelete && (
        <Modal
          open
          onClose={() => setConfirmDelete(null)}
          title="Delete product?"
          size="sm"
          footer={
            <>
              <button className="btn-ghost" onClick={() => setConfirmDelete(null)}>
                Cancel
              </button>
              <button
                className="btn bg-rose-600 text-white hover:bg-rose-700"
                onClick={() => {
                  db.remove('products', confirmDelete.id)
                  toast(`${confirmDelete.name} deleted`, 'info')
                  setConfirmDelete(null)
                }}
              >
                Delete
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            This will permanently remove <b>{confirmDelete.name}</b> from your inventory.
          </p>
        </Modal>
      )}
    </div>
  )
}

function ProductModal({ product, categories, onClose }) {
  const isNew = !product.id
  const [form, setForm] = useState({
    name: product.name || '',
    categoryId: product.categoryId || categories[0]?.id || '',
    price: product.price ?? '',
    cost: product.cost ?? '',
    stock: product.stock ?? '',
    barcode: product.barcode || '',
    emoji: product.emoji || '🛍️',
  })

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  function save() {
    if (!form.name.trim()) return toast('Product name is required', 'error')
    const payload = {
      name: form.name.trim(),
      categoryId: form.categoryId,
      price: Number(form.price) || 0,
      cost: Number(form.cost) || 0,
      stock: Number(form.stock) || 0,
      barcode: form.barcode.trim(),
      emoji: form.emoji,
    }
    if (isNew) {
      db.insert('products', payload)
      toast('Product added', 'success')
    } else {
      db.update('products', product.id, payload)
      toast('Product updated', 'success')
    }
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? 'Add product' : 'Edit product'}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={save}>
            {isNew ? 'Add product' : 'Save changes'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label">Icon</label>
          <div className="flex flex-wrap gap-1.5">
            {EMOJIS.map((e) => (
              <button
                key={e}
                onClick={() => set('emoji', e)}
                className={
                  'grid h-9 w-9 place-items-center rounded-lg text-lg transition ' +
                  (form.emoji === e ? 'bg-brand-100 ring-2 ring-brand-400' : 'bg-slate-50 hover:bg-slate-100')
                }
              >
                {e}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label">Name</label>
          <input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Caramel Latte" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Category</label>
            <select className="input" value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Barcode / SKU</label>
            <input className="input" value={form.barcode} onChange={(e) => set('barcode', e.target.value)} placeholder="100001" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="label">Cost</label>
            <input type="number" className="input" value={form.cost} onChange={(e) => set('cost', e.target.value)} placeholder="0.00" />
          </div>
          <div>
            <label className="label">Price</label>
            <input type="number" className="input" value={form.price} onChange={(e) => set('price', e.target.value)} placeholder="0.00" />
          </div>
          <div>
            <label className="label">Stock</label>
            <input type="number" className="input" value={form.stock} onChange={(e) => set('stock', e.target.value)} placeholder="0" />
          </div>
        </div>
      </div>
    </Modal>
  )
}
