import { useEffect, useState } from 'react'
import Sidebar from './components/Sidebar'
import Toaster from './components/Toaster'
import LockScreen from './components/LockScreen'
import LicenseBanner from './components/LicenseBanner'
import ActivateModal from './components/ActivateModal'
import { useLock, lockActions } from './store/useLock'
import { useSettings } from './store/useDB'
import Dashboard from './pages/Dashboard'
import Register from './pages/Register'
import Inventory from './pages/Inventory'
import Customers from './pages/Customers'
import Transactions from './pages/Transactions'
import Reports from './pages/Reports'
import SettingsPage from './pages/Settings'

const PAGES = {
  dashboard: Dashboard,
  register: Register,
  inventory: Inventory,
  customers: Customers,
  transactions: Transactions,
  reports: Reports,
  settings: SettingsPage,
}

export default function App() {
  const [page, setPage] = useState('register')
  const [activateOpen, setActivateOpen] = useState(false)
  const locked = useLock()
  const settings = useSettings()
  const Active = PAGES[page]

  // Auto-lock after a period of inactivity (when enabled in Settings).
  useEffect(() => {
    if (locked || !settings.autoLock) return
    const ms = (Number(settings.autoLockMinutes) || 5) * 60000
    let timer
    const reset = () => {
      clearTimeout(timer)
      timer = setTimeout(() => lockActions.lock(), ms)
    }
    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel']
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }))
    reset()
    return () => {
      clearTimeout(timer)
      events.forEach((e) => window.removeEventListener(e, reset))
    }
  }, [locked, settings.autoLock, settings.autoLockMinutes])

  return (
    <>
      {locked ? (
        <LockScreen />
      ) : (
        <div className="flex h-full flex-col">
          <LicenseBanner onActivate={() => setActivateOpen(true)} />
          <div className="flex min-h-0 flex-1 bg-mesh">
            <Sidebar page={page} setPage={setPage} />
            <main className="flex-1 overflow-y-auto">
              <div key={page} className="animate-fade-up">
                <Active goTo={setPage} onActivate={() => setActivateOpen(true)} />
              </div>
            </main>
          </div>
        </div>
      )}
      <ActivateModal open={activateOpen} onClose={() => setActivateOpen(false)} />
      <Toaster />
    </>
  )
}
