import { useSyncExternalStore } from 'react'
import { db, subscribe, initDB } from '../db/database'

initDB()

// A bumping counter that increments on every db.commit() so hooks re-render.
let version = 0
const bump = () => (version += 1)
subscribe(bump)

function useVersion() {
  return useSyncExternalStore(
    (cb) => subscribe(cb),
    () => version,
  )
}

// Reactive collection reads — re-render whenever the database changes.
export function useCollection(name) {
  useVersion()
  return db.all(name)
}

export function useSettings() {
  useVersion()
  return db.settings()
}

export { db }
