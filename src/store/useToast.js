import { useSyncExternalStore } from 'react'

let toasts = []
const subs = new Set()
const emit = () => subs.forEach((fn) => fn())

export function toast(message, type = 'success') {
  const id = Math.random().toString(36).slice(2)
  toasts = [...toasts, { id, message, type }]
  emit()
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id)
    emit()
  }, 2800)
}

export function useToasts() {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
    () => toasts,
  )
}
