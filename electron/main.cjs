// ─────────────────────────────────────────────────────────────────────────────
// Nova POS — Electron main process
// Loads the built web app in a frameless, fullscreen kiosk window. The only
// chrome is a floating close button injected by preload.cjs.
// ─────────────────────────────────────────────────────────────────────────────
const { app, BrowserWindow, ipcMain, Menu } = require('electron')
const path = require('path')

// No application/menu bar at all.
Menu.setApplicationMenu(null)

let win = null

function createWindow() {
  win = new BrowserWindow({
    fullscreen: true,
    frame: false, // no OS title bar / window controls
    autoHideMenuBar: true,
    backgroundColor: '#f8fafc',
    show: false,
    icon: path.join(__dirname, '..', 'public', 'favicon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  })

  // Load the production build (Vite `base: './'` makes file:// paths work).
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))

  win.once('ready-to-show', () => {
    win.setFullScreen(true)
    win.show()
  })

  win.on('closed', () => {
    win = null
  })
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Close button → quit the whole app.
ipcMain.on('app-quit', () => app.quit())

app.on('window-all-closed', () => app.quit())
