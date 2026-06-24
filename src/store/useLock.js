import { useSyncExternalStore } from 'react'
import { db } from '../db/database'

// The app always starts locked — a PIN is required on every program start.
let locked = true
const subs = new Set()
const emit = () => subs.forEach((fn) => fn())

export const lockActions = {
  lock() {
    locked = true
    emit()
  },
  unlock() {
    locked = false
    emit()
  },
  /** Verify an entered PIN against the stored one (defaults to 0000). */
  verify(pin) {
    const real = String(db.settings().pin ?? '0000')
    if (String(pin) === real) {
      locked = false
      emit()
      return true
    }
    return false
  },
}

export function useLock() {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
    () => locked,
  )
}
