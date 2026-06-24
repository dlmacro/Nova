import { CheckCircle2, AlertTriangle, Info, XCircle } from 'lucide-react'
import { useToasts } from '../store/useToast'

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
}
const STYLES = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  error: 'border-rose-200 bg-rose-50 text-rose-700',
  warning: 'border-amber-200 bg-amber-50 text-amber-700',
  info: 'border-brand-200 bg-brand-50 text-brand-700',
}

export default function Toaster() {
  const toasts = useToasts()
  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-50 flex w-80 flex-col gap-2">
      {toasts.map((t) => {
        const Icon = ICONS[t.type] || Info
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex animate-pop items-center gap-3 rounded-xl border px-4 py-3 shadow-soft ${STYLES[t.type]}`}
          >
            <Icon size={18} className="shrink-0" />
            <p className="text-sm font-medium">{t.message}</p>
          </div>
        )
      })}
    </div>
  )
}
