import { money, dateTime } from '../utils/format'

export default function Receipt({ txn, settings }) {
  if (!txn) return null
  return (
    <div className="mx-auto max-w-xs rounded-xl border border-slate-200 bg-white p-5 font-mono text-[13px] text-slate-700">
      <div className="text-center">
        <p className="font-display text-base font-bold tracking-tight text-slate-800">{settings.storeName}</p>
        <p className="text-[11px] text-slate-400">{settings.address}</p>
        <p className="text-[11px] text-slate-400">{settings.phone}</p>
      </div>
      <div className="my-3 border-t border-dashed border-slate-300" />
      <div className="flex justify-between text-[11px] text-slate-500">
        <span>{txn.number}</span>
        <span>{dateTime(txn.createdAt)}</span>
      </div>
      <p className="text-[11px] text-slate-500">Cashier: {settings.cashier}</p>
      <p className="text-[11px] text-slate-500">Customer: {txn.customerName}</p>
      <div className="my-3 border-t border-dashed border-slate-300" />
      <ul className="space-y-1">
        {txn.items.map((i) => (
          <li key={i.productId} className="flex justify-between">
            <span className="truncate pr-2">
              {i.qty}× {i.name}
            </span>
            <span>{money(i.price * i.qty)}</span>
          </li>
        ))}
      </ul>
      <div className="my-3 border-t border-dashed border-slate-300" />
      <Line label="Subtotal" value={money(txn.subtotal)} />
      {txn.discount > 0 && <Line label="Discount" value={`-${money(txn.discount)}`} />}
      <Line label="Tax" value={money(txn.tax)} />
      <div className="mt-1 flex justify-between text-base font-bold text-slate-900">
        <span>TOTAL</span>
        <span>{money(txn.total)}</span>
      </div>
      <div className="mt-2 text-[12px]">
        <Line label={`Paid (${txn.method})`} value={money(txn.tendered)} />
        {txn.change > 0 && <Line label="Change" value={money(txn.change)} />}
      </div>
      <div className="my-3 border-t border-dashed border-slate-300" />
      <p className="text-center text-[11px] text-slate-400">{settings.receiptFooter}</p>
    </div>
  )
}

function Line({ label, value }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-500">{label}</span>
      <span>{value}</span>
    </div>
  )
}
