// Robust launcher for the Electron app.
// Run with plain Node (`node electron/launch.cjs`). When executed as Node,
// `require('electron')` returns the path to the Electron binary, which we then
// spawn with a cleaned environment — stripping ELECTRON_RUN_AS_NODE so the app
// starts in GUI mode even when launched from inside another Electron app
// (e.g. VS Code's integrated terminal), which would otherwise force Node mode.
const { spawn } = require('child_process')
const path = require('path')
const electronPath = require('electron')

const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
delete env.ELECTRON_NO_ATTACH_CONSOLE

const child = spawn(electronPath, [path.join(__dirname, '..')], {
  stdio: 'inherit',
  env,
})

child.on('close', (code) => process.exit(code ?? 0))
