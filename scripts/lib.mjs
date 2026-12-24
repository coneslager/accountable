// Shared helpers for the launcher scripts. Plain Node, no shell syntax, so it behaves the same everywhere.
import { spawn } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const apiPort = Number(process.env.ACCOUNTABLE_API_PORT || 8000)
export const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT || 5173)

export function run(cmd, args, opts = {}) {
  return spawn(cmd, args, { cwd: root, stdio: 'inherit', ...opts })
}

export function runToEnd(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const child = run(cmd, args, opts)
    child.on('error', (err) => {
      console.error(`Could not start ${cmd}: ${err.message}`)
      resolve(1)
    })
    child.on('exit', (code) => resolve(code ?? 1))
  })
}

export function portIsFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => server.close(() => resolve(true)))
    server.listen(port, '127.0.0.1')
  })
}

export async function requireFreePorts(ports) {
  for (const [name, port] of ports) {
    if (!(await portIsFree(port))) {
      console.error(
        `\nPort ${port} (${name}) is already in use. Close whatever is using it, or choose another port with ` +
          `ACCOUNTABLE_${name === 'API' ? 'API' : 'WEB'}_PORT.\n`,
      )
      process.exit(1)
    }
  }
}

export const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')
export const vitestBin = path.join(root, 'node_modules', 'vitest', 'vitest.mjs')
export const playwrightBin = path.join(root, 'node_modules', '@playwright', 'test', 'cli.js')

export function apiArgs(port = apiPort) {
  return ['run', 'uvicorn', 'app.main:app', '--app-dir', 'backend', '--host', '127.0.0.1', '--port', String(port)]
}

// Start the API and the web app together; stop both when either ends or on Ctrl+C.
export function startBoth({ apiPort: ap, webPort: wp, env = {} }) {
  const childEnv = { ...process.env, ACCOUNTABLE_API_PORT: String(ap), ACCOUNTABLE_WEB_PORT: String(wp), ...env }
  const api = run('uv', apiArgs(ap), { env: childEnv })
  const web = run(process.execPath, [viteBin, '--host', '127.0.0.1'], { cwd: path.join(root, 'frontend'), env: childEnv })
  let stopping = false
  const stop = (code = 0) => {
    if (stopping) return
    stopping = true
    for (const child of [api, web]) {
      if (child.exitCode === null) {
        if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
        else child.kill('SIGTERM')
      }
    }
    setTimeout(() => process.exit(code), 500)
  }
  api.on('exit', (c) => { if (!stopping) console.error('The API stopped.'); stop(c ?? 1) })
  web.on('exit', (c) => { if (!stopping) console.error('The web app stopped.'); stop(c ?? 1) })
  api.on('error', (e) => { console.error(`Could not start the API (is uv installed?): ${e.message}`); stop(1) })
  process.on('SIGINT', () => stop(0))
  process.on('SIGTERM', () => stop(0))
  return { api, web, stop }
}
