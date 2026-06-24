import { classNames } from '../utils/format'

export function StatCard({ icon: Icon, label, value, sub, tone = 'brand', trend }) {
  const tones = {
    brand: 'from-brand-500 to-brand-600',
    cyan: 'from-accent-400 to-accent-600',
    emerald: 'from-emerald-400 to-emerald-600',
    amber: 'from-amber-400 to-amber-500',
    violet: 'from-violet-400 to-violet-600',
  }
  return (
    <div className="card group relative overflow-hidden p-5">
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-gradient-to-br opacity-[0.07] blur-xl transition group-hover:opacity-20"
        style={{}} />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-800">{value}</p>
          {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
        </div>
        <div className={classNames('rounded-xl bg-gradient-to-br p-2.5 text-white shadow-glow', tones[tone])}>
          <Icon size={20} />
        </div>
      </div>
      {trend != null && (
        <div className="mt-3 flex items-center gap-1.5">
          <span
            className={classNames(
              'chip',
              trend >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600',
            )}
          >
            {trend >= 0 ? '▲' : '▼'} {Math.abs(trend).toFixed(1)}%
          </span>
          <span className="text-xs text-slate-400">vs. yesterday</span>
        </div>
      )}
    </div>
  )
}

export function Empty({ icon: Icon, title, hint }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-14 text-center">
      {Icon && (
        <div className="mb-3 rounded-2xl bg-white p-4 text-slate-300 shadow-soft">
          <Icon size={28} />
        </div>
      )}
      <p className="font-semibold text-slate-600">{title}</p>
      {hint && <p className="mt-1 max-w-xs text-sm text-slate-400">{hint}</p>}
    </div>
  )
}

export function Badge({ children, tone = 'slate' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-600',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    brand: 'bg-brand-50 text-brand-600',
    cyan: 'bg-cyan-50 text-cyan-700',
    violet: 'bg-violet-50 text-violet-600',
  }
  return <span className={classNames('chip', tones[tone])}>{children}</span>
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-800">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}
