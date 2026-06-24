import { useMemo, useState } from 'react'
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts'
import { DollarSign, TrendingUp, ReceiptText, Percent } from 'lucide-react'
import { useCollection } from '../store/useDB'
import { money, isSameDay } from '../utils/format'
import { PageHeader, StatCard } from '../components/ui'

const RANGES = [
  { id: 7, label: '7 days' },
  { id: 14, label: '14 days' },
  { id: 30, label: '30 days' },
]
const METHOD_COLORS = { cash: '#16a34a', card: '#3b65ff', wallet: '#06b6d4' }
const CAT_COLORS = ['#3b65ff', '#06b6d4', '#16a34a', '#d97706', '#7c3aed', '#e11d48']

export default function Reports() {
  const transactions = useCollection('transactions')
  const categories = useCollection('categories')
  const products = useCollection('products')
  const [range, setRange] = useState(14)

  const sales = useMemo(() => {
    const cutoff = Date.now() - range * 864e5
    return transactions.filter((t) => t.status !== 'refunded' && t.createdAt >= cutoff)
  }, [transactions, range])

  const kpis = useMemo(() => {
    const revenue = sales.reduce((s, t) => s + t.total, 0)
    const profit = sales.reduce(
      (s, t) => s + t.items.reduce((p, i) => p + (i.price - i.cost) * i.qty, 0),
      0,
    )
    const orders = sales.length
    const margin = revenue > 0 ? (profit / revenue) * 100 : 0
    return { revenue, profit, orders, margin }
  }, [sales])

  const daily = useMemo(() => {
    const days = []
    for (let d = range - 1; d >= 0; d--) {
      const ref = new Date(Date.now() - d * 864e5)
      const dayTx = sales.filter((t) => isSameDay(t.createdAt, ref))
      days.push({
        day: ref.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        revenue: Math.round(dayTx.reduce((s, t) => s + t.total, 0)),
        orders: dayTx.length,
      })
    }
    return days
  }, [sales, range])

  const byMethod = useMemo(() => {
    const map = {}
    sales.forEach((t) => (map[t.method] = (map[t.method] || 0) + t.total))
    return Object.entries(map).map(([name, value]) => ({ name, value: Math.round(value) }))
  }, [sales])

  const byCategory = useMemo(() => {
    const catOf = {}
    products.forEach((p) => (catOf[p.id] = p.categoryId))
    const map = {}
    sales.forEach((t) =>
      t.items.forEach((i) => {
        const cid = catOf[i.productId] || 'other'
        map[cid] = (map[cid] || 0) + i.price * i.qty
      }),
    )
    return categories
      .map((c) => ({ name: c.name, value: Math.round(map[c.id] || 0) }))
      .filter((c) => c.value > 0)
      .sort((a, b) => b.value - a.value)
  }, [sales, products, categories])

  return (
    <div className="p-6">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Understand sales trends, margins and product performance."
        actions={
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
            {RANGES.map((r) => (
              <button
                key={r.id}
                onClick={() => setRange(r.id)}
                className={
                  'rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ' +
                  (range === r.id ? 'bg-white text-brand-600 shadow-soft' : 'text-slate-500 hover:text-slate-700')
                }
              >
                {r.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard icon={DollarSign} label="Revenue" value={money(kpis.revenue)} tone="brand" />
        <StatCard icon={TrendingUp} label="Gross profit" value={money(kpis.profit)} tone="emerald" />
        <StatCard icon={ReceiptText} label="Orders" value={kpis.orders} tone="cyan" />
        <StatCard icon={Percent} label="Profit margin" value={`${kpis.margin.toFixed(1)}%`} tone="violet" />
      </div>

      <div className="card mb-4 p-5">
        <h3 className="mb-4 font-display text-lg font-bold text-slate-800">Daily revenue</h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={daily} margin={{ left: -16, right: 8, top: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={48} />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13 }}
                formatter={(v) => [money(v), 'Revenue']}
              />
              <Bar dataKey="revenue" fill="#3b65ff" radius={[6, 6, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="mb-4 font-display text-lg font-bold text-slate-800">Sales by payment method</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={byMethod} dataKey="value" nameKey="name" innerRadius={60} outerRadius={90} paddingAngle={3}>
                  {byMethod.map((e) => (
                    <Cell key={e.name} fill={METHOD_COLORS[e.name] || '#94a3b8'} />
                  ))}
                </Pie>
                <Tooltip formatter={(v, n) => [money(v), n]} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13, textTransform: 'capitalize' }} />
                <Legend formatter={(v) => <span className="text-sm capitalize text-slate-600">{v}</span>} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="mb-4 font-display text-lg font-bold text-slate-800">Revenue by category</h3>
          <div className="space-y-3 pt-2">
            {byCategory.map((c, i) => {
              const max = byCategory[0]?.value || 1
              return (
                <div key={c.name}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-semibold text-slate-600">{c.name}</span>
                    <span className="font-display font-bold text-slate-700">{money(c.value)}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${(c.value / max) * 100}%`, background: CAT_COLORS[i % CAT_COLORS.length] }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
