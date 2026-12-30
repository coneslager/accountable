// Stop hook: runs `npm run check:quick` when the agent finishes a turn. A failure is sent back to the agent
// (exit code 2) once; on its next stop `stop_hook_active` is true and it is let go, so it can't loop.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

if (JSON.parse(fs.readFileSync(0, 'utf8')).stop_hook_active) process.exit(0)

const root = path.resolve(import.meta.dirname, '../..')
const run = spawnSync('npm run check:quick 2>&1', { cwd: root, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
if (run.status === 0) process.exit(0)

// Send only the output of the checks that failed, so it isn't buried under the ones that passed.
const output = run.stdout.replace(/\x1b\[[0-9;]*m/g, '')
const failed = [...new Set([...output.matchAll(/^FAIL {2}(.+?)\r?$/gm)].map((m) => m[1]))]
const sections = output
  .split(/^(?==== )/m)
  .filter((section) => failed.some((name) => section.split('\n')[0].includes(name)))
  .map((section) => section.slice(-3000))
console.error(`npm run check:quick failed. Fix this before finishing.\nFailed: ${failed.join(', ')}\n`)
console.error((sections.join('\n') || output.slice(-6000)).slice(0, 9000))
process.exit(2)
