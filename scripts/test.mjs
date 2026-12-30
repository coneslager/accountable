// Runs the backend, frontend and end-to-end suites, always all three, and exits 1 if any of them fails.
// The unit suites also fail below 80% coverage (set in pyproject.toml and frontend/vite.config.ts).
// `npm test backend` (or frontend, end-to-end, or several of them) runs just those.
import path from 'node:path'
import { root, runToEnd, vitestBin, playwrightBin } from './lib.mjs'

const steps = [
  ['Backend tests (pytest)', 'uv', ['run', 'pytest', '-q', '--cov'], {}],
  ['Frontend tests (Vitest)', process.execPath, [vitestBin, 'run', '--coverage'], { cwd: path.join(root, 'frontend') }],
  ['End-to-end tests (Playwright)', process.execPath, [playwrightBin, 'test', '--config', 'e2e/playwright.config.ts'], {}],
]
const only = process.argv.slice(2)
const results = []
for (const [i, [name, cmd, args, opts]] of steps.entries()) {
  if (only.length && !only.some((word) => name.toLowerCase().includes(word.toLowerCase()))) continue
  console.log(`\n=== ${i + 1}/${steps.length} ${name} ===\n`)
  const code = await runToEnd(cmd, args, opts)
  results.push([name, code === 0])
}

console.log('\n=== Summary ===')
for (const [name, ok] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`)
if (!results.length) {
  console.error(`No test suite matches "${only.join(' ')}".`)
  process.exit(1)
}
const failed = results.filter(([, ok]) => !ok)
if (failed.length) console.error(`\n${failed.length} of ${results.length} suites failed.`)
else console.log('\nAll suites passed.')
process.exit(failed.length ? 1 : 0)
