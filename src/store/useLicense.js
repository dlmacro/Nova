import { db, useSettings } from './useDB'
import { toast } from './useToast'
import { validateKey, normalizeKey, getTrialStart } from '../license/licenseCore'

export const TRIAL_DAYS = 14
const DAY = 86400000

/** Derive license state from settings (pure). */
export function getLicense(settings) {
  const key = settings.licenseKey
  if (key && validateKey(key)) {
    return { tier: 'pro', daysLeft: Infinity, key }
  }
  // Trial start lives outside the resettable DB (see licenseCore).
  const start = getTrialStart()
  const msLeft = start + TRIAL_DAYS * DAY - Date.now()
  const daysLeft = Math.max(0, Math.ceil(msLeft / DAY))
  return { tier: daysLeft > 0 ? 'trial' : 'expired', daysLeft, key: null }
}

/** Reactive license hook. */
export function useLicense() {
  const settings = useSettings()
  const lic = getLicense(settings)
  return {
    ...lic,
    isPro: lic.tier === 'pro',
    isTrial: lic.tier === 'trial',
    isExpired: lic.tier === 'expired',
    // Features are limited once the trial has expired and no key is active.
    isLimited: lic.tier === 'expired',
  }
}

export function activate(key) {
  if (!validateKey(key)) {
    toast('Invalid activation key', 'error')
    return false
  }
  db.saveSettings({ licenseKey: normalizeKey(key) })
  toast('Product activated — thank you!', 'success')
  return true
}

export function deactivate() {
  db.saveSettings({ licenseKey: null })
  toast('License removed', 'info')
}
