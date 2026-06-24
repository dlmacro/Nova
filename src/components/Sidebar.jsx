import {
  LayoutDashboard,
  ScanLine,
  Package,
  Users,
  ReceiptText,
  BarChart3,
  Settings,
  Sparkles,
  Lock,
} from 'lucide-react'
import { classNames } from '../utils/format'
import { useSettings } from '../store/useDB'
import { lockActions } from '../store/useLock'

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'register', label: 'Register', icon: ScanLine },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'transactions', label: 'Transactions', icon: ReceiptText },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export default function Sidebar({ page, setPage }) {
  const settings = useSettings()
  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white/80 backdrop-blur">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 text-white shadow-glow">
          <Sparkles size={20} />
        </div>
        <div>
          <p className="font-display text-lg font-extrabold leading-none text-slate-800">Nova POS</p>
          <p className="mt-1 text-xs text-slate-400">{settings.storeName}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2">
        {NAV.map((item) => {
          const active = page === item.id
          return (
            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              className={classNames(
                'group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all',
                active
                  ? 'bg-brand-600 text-white shadow-glow'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800',
              )}
            >
              <item.icon
                size={18}
                className={active ? 'text-white' : 'text-slate-400 group-hover:text-brand-500'}
              />
              {item.label}
            </button>
          )
        })}
      </nav>

      <div className="m-3 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-700 p-4 text-white">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-white/60">Cashier</p>
            <p className="mt-1 font-display text-base font-bold">{settings.cashier}</p>
            <p className="mt-2 text-[11px] text-white/50">Shift in progress · v1.0</p>
          </div>
          <button
            onClick={() => lockActions.lock()}
            title="Lock register"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white"
          >
            <Lock size={16} />
          </button>
        </div>
      </div>
    </aside>
  )
}
