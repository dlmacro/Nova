import { useState } from 'react'
import { Store, Receipt, Database, Save, Download, RotateCcw, Percent, ShoppingBag, Check, ShieldCheck, KeyRound, BadgeCheck, Clock } from 'lucide-react'
import { db, useSettings } from '../store/useDB'
import { toast } from '../store/useToast'
import { PageHeader, Badge } from '../components/ui'
import Modal from '../components/Modal'
import { SHOP_TYPES, getShopType } from '../db/shopPresets'
import { useLicense, deactivate, TRIAL_DAYS } from '../store/useLicense'
import { formatKey } from '../license/licenseCore'

const CURRENCIES = [
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: '€' },
  { code: 'GBP', symbol: '£' },
  { code: 'INR', symbol: '₹' },
  { code: 'JPY', symbol: '¥' },
  { code: 'AED', symbol: 'د.إ' },
  { code: 'LKR', symbol: 'Rs' },
]

export default function Settings({ onActivate }) {
  const settings = useSettings()
  const license = useLicense()
  const [form, setForm] = useState(settings)
  const [resetOpen, setResetOpen] = useState(false)
  const [shopTarget, setShopTarget] = useState(null) // pending shop-type switch
  const [pins, setPins] = useState({ current: '', next: '', confirm: '' })
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const setPin = (k, v) => setPins((p) => ({ ...p, [k]: v.replace(/\D/g, '').slice(0, 8) }))
  const currentShop = settings.shopType || 'cafe'

  function updatePin() {
    const real = String(settings.pin ?? '0000')
    if (pins.current !== real) return toast('Current PIN is incorrect', 'error')
    if (pins.next.length < 4) return toast('New PIN must be at least 4 digits', 'error')
    if (pins.next !== pins.confirm) return toast('New PINs do not match', 'error')
    db.saveSettings({ pin: pins.next })
    setForm(db.settings())
    setPins({ current: '', next: '', confirm: '' })
    toast('PIN updated', 'success')
  }

  function save() {
    db.saveSettings({
      ...form,
      taxRate: Number(form.taxRate) || 0,
      lowStockThreshold: Number(form.lowStockThreshold) || 0,
      autoLockMinutes: Math.max(1, Number(form.autoLockMinutes) || 5),
    })
    toast('Settings saved', 'success')
  }

  function exportData() {
    const blob = new Blob([db.export()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nova-pos-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast('Backup downloaded', 'success')
  }

  return (
    <div className="p-6">
      <PageHeader
        title="Settings"
        subtitle="Configure your store, taxes, receipts and data."
        actions={
          <button className="btn-primary" onClick={save}>
            <Save size={18} /> Save changes
          </button>
        }
      />

      {/* Shop type ─ selects the kind of store and its product categories */}
      <div className="card mb-4 p-5">
        <div className="mb-1 flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
            <ShoppingBag size={18} />
          </span>
          <h3 className="font-display text-lg font-bold text-slate-800">Shop type</h3>
        </div>
        <p className="mb-4 ml-11 text-sm text-slate-500">
          Choose your business type — this sets the product categories and a matching starter catalog.
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {SHOP_TYPES.map((s) => {
            const active = currentShop === s.id
            return (
              <button
                key={s.id}
                onClick={() => (active ? null : setShopTarget(s))}
                className={
                  'relative flex flex-col items-start gap-2 rounded-xl border-2 p-3.5 text-left transition ' +
                  (active
                    ? 'border-brand-500 bg-brand-50'
                    : 'border-slate-200 bg-white hover:border-brand-300 hover:bg-slate-50')
                }
              >
                {active && (
                  <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-brand-600 text-white">
                    <Check size={12} />
                  </span>
                )}
                <span className="text-2xl">{s.emoji}</span>
                <span className="text-sm font-bold leading-tight text-slate-700">{s.name}</span>
                <span className="text-[11px] leading-snug text-slate-400">
                  {s.categories.map((c) => c.name).join(' · ')}
                </span>
              </button>
            )
          })}
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Current: <b className="text-slate-600">{getShopType(currentShop).name}</b> — switching replaces categories &amp;
          products, but keeps customers, transactions and your other settings.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Store profile */}
        <Section icon={Store} title="Store profile">
          <Field label="Store name">
            <input className="input" value={form.storeName} onChange={(e) => set('storeName', e.target.value)} />
          </Field>
          <Field label="Address">
            <input className="input" value={form.address} onChange={(e) => set('address', e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Phone">
              <input className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            </Field>
            <Field label="Cashier on shift">
              <input className="input" value={form.cashier} onChange={(e) => set('cashier', e.target.value)} />
            </Field>
          </div>
        </Section>

        {/* Tax & currency */}
        <Section icon={Percent} title="Tax & currency">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Currency">
              <select
                className="input"
                value={form.currency}
                onChange={(e) => {
                  const c = CURRENCIES.find((x) => x.code === e.target.value)
                  setForm((f) => ({ ...f, currency: c.code, currencySymbol: c.symbol }))
                }}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tax rate (%)">
              <input type="number" className="input" value={form.taxRate} onChange={(e) => set('taxRate', e.target.value)} />
            </Field>
          </div>
          <Field label="Low-stock alert threshold">
            <input
              type="number"
              className="input"
              value={form.lowStockThreshold}
              onChange={(e) => set('lowStockThreshold', e.target.value)}
            />
          </Field>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-slate-50 px-4 py-3">
            <input
              type="checkbox"
              checked={form.taxInclusive}
              onChange={(e) => set('taxInclusive', e.target.checked)}
              className="h-4 w-4 accent-brand-600"
            />
            <span className="text-sm font-medium text-slate-600">Prices include tax</span>
          </label>
        </Section>

        {/* Receipt */}
        <Section icon={Receipt} title="Receipt">
          <Field label="Footer message">
            <textarea
              rows={3}
              className="input resize-none"
              value={form.receiptFooter}
              onChange={(e) => set('receiptFooter', e.target.value)}
            />
          </Field>
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center font-mono text-xs text-slate-500">
            <p className="font-semibold text-slate-700">{form.storeName}</p>
            <p>{form.address}</p>
            <p className="mt-2 text-slate-400">— items —</p>
            <p className="mt-2">{form.receiptFooter}</p>
          </div>
        </Section>

        {/* Security */}
        <Section icon={ShieldCheck} title="Security & lock">
          <div className="rounded-xl bg-slate-50 p-3">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span>
                <span className="block text-sm font-semibold text-slate-700">Auto-lock when idle</span>
                <span className="block text-xs text-slate-400">Require the PIN again after inactivity</span>
              </span>
              <input
                type="checkbox"
                checked={!!form.autoLock}
                onChange={(e) => set('autoLock', e.target.checked)}
                className="h-5 w-5 accent-brand-600"
              />
            </label>
            {form.autoLock && (
              <div className="mt-3 flex items-center gap-2 border-t border-slate-200 pt-3">
                <span className="text-sm text-slate-500">Lock after</span>
                <input
                  type="number"
                  min="1"
                  value={form.autoLockMinutes ?? 5}
                  onChange={(e) => set('autoLockMinutes', e.target.value)}
                  className="input w-20 py-1.5 text-center"
                />
                <span className="text-sm text-slate-500">minutes of inactivity</span>
              </div>
            )}
          </div>
          <p className="-mt-1 text-xs text-slate-400">Auto-lock changes apply when you press “Save changes”.</p>

          <div className="border-t border-slate-100 pt-4">
            <p className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-700">
              <KeyRound size={15} className="text-brand-600" /> Change PIN
            </p>
            <div className="space-y-3">
              <Field label="Current PIN">
                <input
                  type="password"
                  inputMode="numeric"
                  className="input tracking-[0.3em]"
                  value={pins.current}
                  onChange={(e) => setPin('current', e.target.value)}
                  placeholder="••••"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="New PIN">
                  <input
                    type="password"
                    inputMode="numeric"
                    className="input tracking-[0.3em]"
                    value={pins.next}
                    onChange={(e) => setPin('next', e.target.value)}
                    placeholder="••••"
                  />
                </Field>
                <Field label="Confirm PIN">
                  <input
                    type="password"
                    inputMode="numeric"
                    className="input tracking-[0.3em]"
                    value={pins.confirm}
                    onChange={(e) => setPin('confirm', e.target.value)}
                    placeholder="••••"
                  />
                </Field>
              </div>
              <button className="btn-soft w-full" onClick={updatePin}>
                <KeyRound size={16} /> Update PIN
              </button>
            </div>
          </div>
        </Section>

        {/* License */}
        <Section icon={BadgeCheck} title="License & activation">
          <div
            className={
              'flex items-center justify-between rounded-xl p-4 ' +
              (license.isPro
                ? 'bg-emerald-50'
                : license.isExpired
                  ? 'bg-rose-50'
                  : 'bg-brand-50')
            }
          >
            <div>
              <p className="flex items-center gap-1.5 text-sm font-bold text-slate-700">
                {license.isPro ? (
                  <>
                    <BadgeCheck size={16} className="text-emerald-600" /> Full version
                  </>
                ) : license.isExpired ? (
                  <>
                    <Clock size={16} className="text-rose-600" /> Trial expired
                  </>
                ) : (
                  <>
                    <Clock size={16} className="text-brand-600" /> Trial · {license.daysLeft} day
                    {license.daysLeft === 1 ? '' : 's'} left
                  </>
                )}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {license.isPro
                  ? `Activated · ${formatKey(license.key)}`
                  : `Free trial runs for ${TRIAL_DAYS} days. Activate a product key to unlock everything.`}
              </p>
            </div>
            <Badge tone={license.isPro ? 'green' : license.isExpired ? 'rose' : 'brand'}>
              {license.isPro ? 'PRO' : 'TRIAL'}
            </Badge>
          </div>
          {license.isPro ? (
            <button className="btn-ghost w-full" onClick={deactivate}>
              Remove license
            </button>
          ) : (
            <button className="btn-primary w-full" onClick={() => onActivate?.()}>
              <KeyRound size={16} /> Enter activation key
            </button>
          )}
        </Section>

        {/* Data */}
        <Section icon={Database} title="Data management">
          <p className="text-sm text-slate-500">
            Your entire POS runs locally in this browser. Back up your data, or factory reset to an
            empty store with no sample data.
          </p>
          <div className="flex flex-col gap-3">
            <button className="btn-ghost justify-start" onClick={exportData}>
              <Download size={18} /> Export backup (.json)
            </button>
            <button className="btn justify-start bg-rose-50 text-rose-600 hover:bg-rose-100" onClick={() => setResetOpen(true)}>
              <RotateCcw size={18} /> Factory reset (empty store)
            </button>
          </div>
        </Section>
      </div>

      {shopTarget && (
        <Modal
          open
          onClose={() => setShopTarget(null)}
          title={`Switch to ${shopTarget.name}?`}
          size="sm"
          footer={
            <>
              <button className="btn-ghost" onClick={() => setShopTarget(null)}>
                Cancel
              </button>
              <button
                className="btn-primary"
                onClick={() => {
                  db.applyShopType(shopTarget.id)
                  setForm(db.settings())
                  toast(`Switched to ${shopTarget.name}`, 'success')
                  setShopTarget(null)
                }}
              >
                Switch shop type
              </button>
            </>
          }
        >
          <div className="space-y-3 text-sm text-slate-600">
            <p>
              This loads the <b>{shopTarget.name}</b> catalog and replaces your current product
              categories and products.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {shopTarget.categories.map((c) => (
                <Badge key={c.id} tone="brand">
                  {c.name}
                </Badge>
              ))}
            </div>
            <p className="text-xs text-slate-400">
              Customers and past transactions are kept. Tip: export a backup first from Data management below.
            </p>
          </div>
        </Modal>
      )}

      {resetOpen && (
        <Modal
          open
          onClose={() => setResetOpen(false)}
          title="Factory reset?"
          size="sm"
          footer={
            <>
              <button className="btn-ghost" onClick={() => setResetOpen(false)}>
                Cancel
              </button>
              <button
                className="btn bg-rose-600 text-white hover:bg-rose-700"
                onClick={() => {
                  db.reset()
                  setForm(db.settings())
                  setResetOpen(false)
                  toast('Store reset — all data cleared', 'info')
                }}
              >
                Erase all data
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            This permanently erases <b>all products, customers and transactions</b>, leaving an empty
            store. No sample data is restored. Your store settings and current shop-type categories
            are kept. This cannot be undone.
          </p>
        </Modal>
      )}
    </div>
  )
}

function Section({ icon: Icon, title, children }) {
  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center gap-2">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
          <Icon size={18} />
        </span>
        <h3 className="font-display text-lg font-bold text-slate-800">{title}</h3>
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  )
}
