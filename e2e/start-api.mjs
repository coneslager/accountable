// Starts the API for the end-to-end run on a brand-new throwaway database.
// Only database files inside e2e/.tmp are touched.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const tmp = path.join(root, 'e2e', '.tmp')
fs.mkdirSync(tmp, { recursive: true })
for (const name of fs.readdirSync(tmp)) {
  if (/\.db(-wal|-shm|-journal)?$/.test(name)) fs.unlinkSync(path.join(tmp, name))
}

const port = process.env.ACCOUNTABLE_API_PORT
const child = spawn('uv', ['run', 'uvicorn', 'app.main:app', '--app-dir', 'backend', '--host', '127.0.0.1', '--port', port], {
  cwd: root,
  stdio: 'inherit',
})
child.on('exit', (code) => process.exit(code ?? 0))
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill())
