import { useMemo } from 'react'
import {
  DollarSign,
  ReceiptText,
  TrendingUp,
  Package,
  ArrowRight,
  Crown,
  AlertTriangle,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import { useCollection, useSettings } from '../store/useDB'
import { money, shortDate, isSameDay, timeOnly } from '../utils/format'
import { StatCard, Badge } from '../components/ui'

export default function Dashboard({ goTo }) {
  const transactions = useCollection('transactions')
  const products = useCollection('products')
  const settings = useSettings()

  const sales = useMemo(() => transactions.filter((t) => t.status !== 'refunded'), [transactions])

  const m = useMemo(() => {
    const today = sales.filter((t) => isSameDay(t.createdAt))
    const yesterday = sales.filter((t) => isSameDay(t.createdAt, new Date(Date.now() - 864e5)))
    const sum = (arr) => arr.reduce((s, t) => s + t.total, 0)
    const profit = (arr) =>
      arr.reduce((s, t) => s + t.items.reduce((p, i) => p + (i.price - i.cost) * i.qty, 0), 0)
    const todayRev = sum(today)
    const ydayRev = sum(yesterday)
    const trend = ydayRev > 0 ? ((todayRev - ydayRev) / ydayRev) * 100 : 0
    const aov = today.length ? todayRev / today.length : 0
    return {
      todayRev,
      orders: today.length,
      profit: profit(today),
      aov,
      trend,
    }
  }, [sales])

  const chart = useMemo(() => {
    const days = []
    for (let d = 13; d >= 0; d--) {
      const ref = new Date(Date.now() - d * 864e5)
      const rev = sales.filter((t) => isSameDay(t.createdAt, ref)).reduce((s, t) => s + t.total, 0)
      days.push({ day: shortDate(ref), revenue: Math.round(rev) })
    }
    return days
  }, [sales])

  const topProducts = useMemo(() => {
    const map = {}
    sales.forEach((t) =>
      t.items.forEach((i) => {
        map[i.productId] = map[i.productId] || { name: i.name, emoji: i.emoji, qty: 0, rev: 0 }
        map[i.productId].qty += i.qty
        map[i.productId].rev += i.price * i.qty
      }),
    )
    return Object.values(map)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5)
  }, [sales])

  const lowStock = useMemo(
    () => products.filter((p) => p.stock <= settings.lowStockThreshold).sort((a, b) => a.stock - b.stock).slice(0, 5),
    [products, settings.lowStockThreshold],
  )

  const recent = useMemo(() => sales.slice(0, 6), [sales])

  return (
    <div className="p-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-800">
            Good day, {settings.cashier.split(' ')[0]} 👋
          </h1>
          <p className="mt-1 text-sm text-slate-500">Here's how {settings.storeName} is performing today.</p>
        </div>
        <button className="btn-primary" onClick={() => goTo('register')}>
          Open register <ArrowRight size={18} />
        </button>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={DollarSign} label="Today's revenue" value={money(m.todayRev)} tone="brand" trend={m.trend} />
        <StatCard icon={ReceiptText} label="Orders today" value={m.orders} tone="cyan" />
        <StatCard icon={TrendingUp} label="Gross profit" value={money(m.profit)} tone="emerald" />
        <StatCard icon={Package} label="Avg. order value" value={money(m.aov)} tone="violet" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Revenue chart */}
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-slate-800">Revenue · last 14 days</h3>
            <Badge tone="brand">{money(chart.reduce((s, d) => s + d.revenue, 0))} total</Badge>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart} margin={{ left: -16, right: 8, top: 4 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b65ff" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#3b65ff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={48} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13 }}
                  formatter={(v) => [money(v), 'Revenue']}
                />
                <Area type="monotone" dataKey="revenue" stroke="#3b65ff" strokeWidth={2.5} fill="url(#rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top products */}
        <div className="card p-5">
          <div className="mb-4 flex items-center gap-2">
            <Crown size={18} className="text-amber-500" />
            <h3 className="font-display text-lg font-bold text-slate-800">Best sellers</h3>
          </div>
          <ul className="space-y-3">
            {topProducts.map((p, idx) => (
              <li key={p.name} className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-50 text-lg">{p.emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-700">{p.name}</p>
                  <p className="text-xs text-slate-400">{p.qty} sold</p>
                </div>
                <span className="font-display text-sm font-bold text-slate-700">{money(p.rev)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Recent orders */}
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-slate-800">Recent orders</h3>
            <button onClick={() => goTo('transactions')} className="text-sm font-semibold text-brand-600 hover:underline">
              View all
            </button>
          </div>
          <ul className="divide-y divide-slate-50">
            {recent.map((t) => (
              <li key={t.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="text-sm font-semibold text-slate-700">{t.number}</p>
                  <p className="text-xs text-slate-400">
                    {t.customerName} · {timeOnly(t.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-sm font-bold text-slate-800">{money(t.total)}</p>
                  <p className="text-xs capitalize text-slate-400">{t.method}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Low stock */}
        <div className="card p-5">
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-500" />
            <h3 className="font-display text-lg font-bold text-slate-800">Low stock</h3>
          </div>
          {lowStock.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">Everything's well stocked 🎉</p>
          ) : (
            <ul className="space-y-2.5">
              {lowStock.map((p) => (
                <li key={p.id} className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-50 text-lg">{p.emoji}</span>
                  <p className="flex-1 truncate text-sm font-semibold text-slate-700">{p.name}</p>
                  <Badge tone={p.stock <= 0 ? 'rose' : 'amber'}>{p.stock} left</Badge>
                </li>
              ))}
            </ul>
          )}
          <button onClick={() => goTo('inventory')} className="btn-soft mt-4 w-full">
            Manage inventory
          </button>
        </div>
      </div>
    </div>
  )
}
