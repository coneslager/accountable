// Runs every check, even after one fails, and exits 1 if any of them failed.
// `--quick` leaves out the end-to-end tests.
import path from 'node:path'
import { root, runToEnd } from './lib.mjs'

const quick = process.argv.includes('--quick')
const frontend = { cwd: path.join(root, 'frontend') }
const bin = (file) => path.join(root, 'node_modules', file)
const node = (file, args, opts) => [process.execPath, [bin(file), ...args], opts]
const uv = (...args) => ['uv', ['run', ...args]]
// The history is scanned with the default rules only, so that a committed .env is still caught.
const defaultRules = { env: { ...process.env, GITLEAKS_CONFIG_TOML: '[extend]\nuseDefault = true' } }

const steps = [
  ['Prettier', ...node('prettier/bin/prettier.cjs', ['--check', 'frontend'])],
  ['ESLint', ...node('eslint/bin/eslint.js', ['frontend'])],
  ['ruff format', ...uv('ruff', 'format', '--check', 'backend')],
  ['ruff check', ...uv('ruff', 'check', 'backend')],
  ['tsc', ...node('@typescript/native/bin/tsc', ['--noEmit'], frontend)],
  ['ty', ...uv('ty', 'check', 'backend')],
  ['gitleaks (git history)', 'gitleaks', ['git', '.', '--redact', '--no-banner'], defaultRules],
  ['gitleaks (working tree)', 'gitleaks', ['dir', '.', '--redact', '--no-banner']],
  [
    quick ? 'Unit tests with coverage' : 'Tests with coverage (npm test)',
    process.execPath,
    [path.join(root, 'scripts', 'test.mjs'), ...(quick ? ['backend', 'frontend'] : [])],
  ],
]

const results = []
for (const [name, cmd, args, opts] of steps) {
  console.log(`\n=== ${name} ===\n`)
  results.push([name, (await runToEnd(cmd, args, opts)) === 0])
}

console.log(`\n=== Check summary ===`)
for (const [name, ok] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`)
const failed = results.filter(([, ok]) => !ok).length
if (failed) console.error(`\n${failed} of ${results.length} checks failed.`)
else console.log('\nAll checks passed.')
process.exit(failed ? 1 : 0)
