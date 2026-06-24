import { useMemo, useState } from 'react'
import { KeyRound, BadgeCheck, Sparkles, Copy, Check, Fingerprint } from 'lucide-react'
import Modal from './Modal'
import { activate } from '../store/useLicense'
import { formatKey, validateKey, getRequestCode, formatRequest } from '../license/licenseCore'

export default function ActivateModal({ open, onClose }) {
  const [value, setValue] = useState('')
  const [copied, setCopied] = useState(false)
  const requestCode = useMemo(() => formatRequest(getRequestCode()), [])
  const clean = value.replace(/-/g, '')
  const complete = clean.length === 16
  const valid = complete && validateKey(value)

  // Auto-format: uppercase, strip junk, dash every 4 chars.
  function onChange(e) {
    setValue(formatKey(e.target.value))
  }

  function copyRequest() {
    navigator.clipboard?.writeText(requestCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  function submit() {
    if (activate(value)) {
      setValue('')
      onClose()
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="Activate Nova POS"
      subtitle="Node-locked license — one key activates this machine only."
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={submit} disabled={!complete}>
            <BadgeCheck size={16} /> Activate
          </button>
        </>
      }
    >
      {/* Step 1 — request code */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          <Fingerprint size={14} /> Step 1 · Your request code
        </p>
        <div className="flex items-center gap-2">
          <code className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-center font-mono text-base font-bold tracking-[0.2em] text-slate-700">
            {requestCode}
          </code>
          <button onClick={copyRequest} className="btn-ghost shrink-0 px-3 py-2" title="Copy">
            {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Send this code to your vendor to receive the activation key for this device.
        </p>
      </div>

      {/* Step 2 — key entry */}
      <div className="mt-4">
        <label className="label flex items-center gap-1.5">
          <KeyRound size={14} /> Step 2 · Enter product key
        </label>
        <input
          autoFocus
          value={value}
          onChange={onChange}
          onKeyDown={(e) => e.key === 'Enter' && complete && submit()}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          maxLength={19}
          spellCheck={false}
          className={
            'input text-center font-mono text-lg font-bold uppercase tracking-[0.25em] ' +
            (complete ? (valid ? 'border-emerald-400 focus:ring-emerald-100' : 'border-rose-400 focus:ring-rose-100') : '')
          }
        />
        <p className="mt-2 h-4 text-center text-xs">
          {complete ? (
            valid ? (
              <span className="font-semibold text-emerald-600">✓ Valid key for this device</span>
            ) : (
              <span className="font-semibold text-rose-500">✕ Not a valid key for this device</span>
            )
          ) : (
            <span className="text-slate-400">Dashes are added automatically as you type.</span>
          )}
        </p>
      </div>

      <div className="mt-2 flex items-center gap-2 rounded-lg bg-brand-50/60 px-3 py-2 text-xs text-brand-700">
        <Sparkles size={14} /> Unlocks unlimited sales, inventory, smart checkout &amp; reports — for this machine.
      </div>
    </Modal>
  )
}
