// ─────────────────────────────────────────────────────────────────────────────
// Nova POS — Electron preload
// Injects the one piece of window chrome we allow: a floating close button.
// Runs only inside Electron, so the web app stays unchanged in a browser.
// ─────────────────────────────────────────────────────────────────────────────
const { ipcRenderer } = require('electron')

window.addEventListener('DOMContentLoaded', () => {
  const btn = document.createElement('button')
  btn.textContent = '✕'
  btn.title = 'Close Nova POS'
  btn.setAttribute('aria-label', 'Close Nova POS')

  Object.assign(btn.style, {
    position: 'fixed',
    top: '8px',
    right: '8px',
    zIndex: '2147483647',
    width: '34px',
    height: '34px',
    padding: '0',
    border: 'none',
    borderRadius: '10px',
    cursor: 'pointer',
    background: 'rgba(15,23,42,0.06)',
    color: '#334155',
    fontSize: '15px',
    fontWeight: '700',
    lineHeight: '34px',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    boxShadow: '0 1px 3px rgba(0,0,0,0.10)',
    transition: 'background .15s, color .15s, transform .1s',
    // Keep clear of the OS notch / make it draggable-safe.
    WebkitAppRegion: 'no-drag',
  })

  btn.addEventListener('mouseenter', () => {
    btn.style.background = '#e11d48'
    btn.style.color = '#fff'
  })
  btn.addEventListener('mouseleave', () => {
    btn.style.background = 'rgba(15,23,42,0.06)'
    btn.style.color = '#334155'
  })
  btn.addEventListener('mousedown', () => (btn.style.transform = 'scale(0.92)'))
  btn.addEventListener('mouseup', () => (btn.style.transform = 'scale(1)'))
  btn.addEventListener('click', () => ipcRenderer.send('app-quit'))

  document.body.appendChild(btn)
})
