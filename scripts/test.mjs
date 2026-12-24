// Runs the backend, frontend and end-to-end suites in order and fails if any fails.
import path from 'node:path'
import { root, runToEnd, vitestBin, playwrightBin } from './lib.mjs'

const steps = [
  ['Backend tests (pytest)', 'uv', ['run', 'pytest', '-q'], {}],
  ['Frontend tests (Vitest)', process.execPath, [vitestBin, 'run'], { cwd: path.join(root, 'frontend') }],
  ['End-to-end tests (Playwright)', process.execPath, [playwrightBin, 'test', '--config', 'e2e/playwright.config.ts'], {}],
]
const only = process.argv[2]
let failed = false
for (const [i, [name, cmd, args, opts]] of steps.entries()) {
  if (only && !name.toLowerCase().includes(only.toLowerCase())) continue
  console.log(`\n=== ${i + 1}/3 ${name} ===\n`)
  const code = await runToEnd(cmd, args, opts)
  if (code !== 0) {
    console.error(`\n${name} failed.`)
    failed = true
    break
  }
}
process.exit(failed ? 1 : 0)
