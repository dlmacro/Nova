// ─────────────────────────────────────────────────────────────────────────────
// Nova POS — Node-locked license core (challenge–response)
//
// Handshake:
//   1. CLIENT  → derives a Request Code from this machine and sends it to the
//                producer.  getRequestCode()           e.g.  K7QF-3M2P-9XAV
//   2. PRODUCER→ feeds that Request Code into the keygen, which derives the one
//                activation key bound to it.  deriveKeyFromRequest(requestCode)
//   3. CLIENT  → enters the key; the app recomputes the expected key from its
//                OWN request code and compares.  validateKey(key)
//
// Because the key is a deterministic function of the machine's request code, a
// key issued for PC A will not validate on PC B (different request code → a
// different expected key). One key activates exactly one machine.
//
// keygen.html duplicates the producer-side functions verbatim — keep in sync.
//
// NOTE: this is a browser fingerprint, not TPM hardware binding. It deters
// casual key sharing; it is not unbreakable DRM.
// ─────────────────────────────────────────────────────────────────────────────

// Unambiguous charset (no I, O, 0, 1).
export const KEY_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const SALT = 'NOVA-POS-LICENSE-v2'
const MACHINE_STORAGE_KEY = 'nova-pos-machine-id'
const TRIAL_STORAGE_KEY = 'nova-pos-trial'

// ── hashing / encoding ───────────────────────────────────────────────────────
function fnv1a(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Deterministically map any input to `len` chars from KEY_CHARS. */
function encodeChars(input, len) {
  let out = ''
  for (let i = 0; i < len; i++) {
    const h = fnv1a(`${input}#${i}#${input.length}`)
    out += KEY_CHARS[h % KEY_CHARS.length]
  }
  return out
}

// ── trial start (persisted OUTSIDE the resettable app DB) ────────────────────
// Stored in its own localStorage key with a checksum so a factory reset / DB
// clear can't restart the trial, and editing the timestamp is detectable.
function signTrial(ts) {
  return fnv1a(`${SALT}|trial|${ts}`).toString(36)
}

/** Seed the trial-start key once (optionally from a legacy value) if unset. */
export function ensureTrialStart(fallbackTs) {
  try {
    if (localStorage.getItem(TRIAL_STORAGE_KEY) == null) {
      const ts = Number(fallbackTs) || Date.now()
      localStorage.setItem(TRIAL_STORAGE_KEY, `${ts}.${signTrial(ts)}`)
    }
  } catch {
    /* storage unavailable */
  }
}

/** Read the trial start. Missing → start now; tampered → treat as expired (0). */
export function getTrialStart() {
  try {
    const raw = localStorage.getItem(TRIAL_STORAGE_KEY)
    if (raw == null) {
      const ts = Date.now()
      localStorage.setItem(TRIAL_STORAGE_KEY, `${ts}.${signTrial(ts)}`)
      return ts
    }
    const [tsStr, sig] = raw.split('.')
    const ts = Number(tsStr)
    if (ts && signTrial(ts) === sig) return ts
    return 0 // tampered / corrupt → no trial remaining
  } catch {
    return Date.now()
  }
}

// ── formatting helpers ───────────────────────────────────────────────────────
export function normalizeKey(key) {
  return String(key || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16)
}
export function formatKey(key) {
  return (normalizeKey(key).match(/.{1,4}/g) || []).join('-')
}
export function normalizeRequest(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)
}
export function formatRequest(code) {
  return (normalizeRequest(code).match(/.{1,4}/g) || []).join('-')
}

// ── machine fingerprint (client side) ────────────────────────────────────────
// Stable per-machine signals + a persisted install id. The install id lives in
// its own localStorage key so it survives the app's "factory reset".
function getInstallId() {
  try {
    let id = localStorage.getItem(MACHINE_STORAGE_KEY)
    if (!id) {
      id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : Date.now().toString(36) + Math.random().toString(36).slice(2)
      localStorage.setItem(MACHINE_STORAGE_KEY, id)
    }
    return id
  } catch {
    return 'no-storage'
  }
}

function deviceSignals() {
  if (typeof navigator === 'undefined') return 'server'
  const n = navigator
  const s = typeof screen !== 'undefined' ? screen : {}
  return [
    n.platform,
    n.hardwareConcurrency,
    n.deviceMemory,
    s.width,
    s.height,
    s.colorDepth,
    new Date().getTimezoneOffset(),
  ].join('|')
}

function machineFingerprint() {
  return `${deviceSignals()}|${getInstallId()}`
}

/** The code the client sends to the producer (12 chars, dash-grouped on display). */
export function getRequestCode() {
  return encodeChars(machineFingerprint(), 12)
}

// ── key derivation (producer side) ───────────────────────────────────────────
/** The single activation key bound to a given request code. */
export function deriveKeyFromRequest(requestCode) {
  const rc = normalizeRequest(requestCode)
  return encodeChars(`${SALT}@${rc}`, 16)
}

// ── validation (client side) ─────────────────────────────────────────────────
/** True iff `key` is the key issued for THIS machine's request code. */
export function validateKey(key) {
  const k = normalizeKey(key)
  if (!/^[A-Z0-9]{16}$/.test(k)) return false
  return k === deriveKeyFromRequest(getRequestCode())
}
