import { Clock, AlertTriangle, BadgeCheck } from 'lucide-react'
import { useLicense } from '../store/useLicense'

export default function LicenseBanner({ onActivate }) {
  const { tier, daysLeft } = useLicense()
  if (tier === 'pro') return null

  const expired = tier === 'expired'
  return (
    <div
      className={
        'flex items-center justify-center gap-3 px-4 py-2 text-sm font-semibold ' +
        (expired ? 'bg-rose-600 text-white' : 'bg-gradient-to-r from-brand-600 to-accent-500 text-white')
      }
    >
      {expired ? <AlertTriangle size={16} /> : <Clock size={16} />}
      <span>
        {expired
          ? 'Your free trial has ended — checkout and editing are locked.'
          : `Trial version · ${daysLeft} day${daysLeft === 1 ? '' : 's'} left`}
      </span>
      <button
        onClick={onActivate}
        className="ml-1 inline-flex items-center gap-1.5 rounded-lg bg-white/20 px-3 py-1 text-xs font-bold transition hover:bg-white/30"
      >
        <BadgeCheck size={14} /> Activate
      </button>
    </div>
  )
}
