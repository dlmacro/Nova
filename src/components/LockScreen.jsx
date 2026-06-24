import { useEffect, useState } from 'react'
import { Sparkles, Delete, LockKeyhole } from 'lucide-react'
import { useSettings } from '../store/useDB'
import { lockActions } from '../store/useLock'

export default function LockScreen() {
  const settings = useSettings()
  const pinLength = Math.max(4, String(settings.pin ?? '0000').length)
  const [entry, setEntry] = useState('')
  const [error, setError] = useState(false)

  function submit(code) {
    if (lockActions.verify(code)) {
      setEntry('')
      setError(false)
    } else {
      setError(true)
      setEntry('')
      // clear the error styling shortly after
      setTimeout(() => setError(false), 600)
    }
  }

  function press(digit) {
    setError(false)
    setEntry((prev) => {
      if (prev.length >= pinLength) return prev
      const next = prev + digit
      if (next.length === pinLength) setTimeout(() => submit(next), 120)
      return next
    })
  }

  function backspace() {
    setError(false)
    setEntry((prev) => prev.slice(0, -1))
  }

  // Hardware keyboard / numpad support.
  useEffect(() => {
    function onKey(e) {
      if (e.key >= '0' && e.key <= '9') press(e.key)
      else if (e.key === 'Backspace') backspace()
      else if (e.key === 'Enter' && entry.length > 0) submit(entry)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry, pinLength])

  return (
    <div className="grid h-full place-items-center bg-mesh bg-slate-50 p-6">
      <div className={'w-full max-w-xs text-center ' + (error ? 'animate-[shake_0.4s]' : 'animate-fade-up')}>
        <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 text-white shadow-glow">
          <Sparkles size={28} />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-slate-800">{settings.storeName}</h1>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-sm text-slate-500">
          <LockKeyhole size={14} /> Enter PIN to unlock
        </p>

        {/* PIN dots */}
        <div className="my-7 flex justify-center gap-3">
          {Array.from({ length: pinLength }).map((_, i) => (
            <span
              key={i}
              className={
                'h-3.5 w-3.5 rounded-full border-2 transition-all ' +
                (error
                  ? 'border-rose-400 bg-rose-400'
                  : i < entry.length
                    ? 'border-brand-500 bg-brand-500 scale-110'
                    : 'border-slate-300 bg-transparent')
              }
            />
          ))}
        </div>

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <KeypadBtn key={n} onClick={() => press(String(n))}>
              {n}
            </KeypadBtn>
          ))}
          <span />
          <KeypadBtn onClick={() => press('0')}>0</KeypadBtn>
          <KeypadBtn onClick={backspace} subtle>
            <Delete size={20} />
          </KeypadBtn>
        </div>

        <p className="mt-6 text-xs text-slate-400">Default PIN is 0000 · change it in Settings → Security</p>
      </div>

      <style>{`@keyframes shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}`}</style>
    </div>
  )
}

function KeypadBtn({ children, onClick, subtle }) {
  return (
    <button
      onClick={onClick}
      className={
        'grid h-16 place-items-center rounded-2xl text-xl font-bold transition active:scale-95 ' +
        (subtle
          ? 'text-slate-400 hover:bg-slate-100'
          : 'border border-slate-200 bg-white text-slate-700 shadow-soft hover:border-brand-300 hover:text-brand-600')
      }
    >
      {children}
    </button>
  )
}
