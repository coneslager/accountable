import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import path from 'node:path'
import { expect, test as base, type APIRequestContext } from '@playwright/test'
import { E2E_API_PORT, E2E_DB, E2E_TODAY } from './playwright.config'

const root = path.resolve(import.meta.dirname, '..')

/** Put the sample data back (the same code `npm run seed` runs). */
export function resetData(db = E2E_DB) {
  execFileSync('uv', ['run', 'python', '-m', 'app.seed', '--reset'], {
    cwd: path.join(root, 'backend'),
    env: { ...process.env, ACCOUNTABLE_DB: db, ACCOUNTABLE_TODAY: E2E_TODAY },
    stdio: 'pipe',
  })
}

export const apiGet = async <T = any>(request: APIRequestContext, p: string, port = E2E_API_PORT): Promise<T> => {
  const r = await request.get(`http://127.0.0.1:${port}/api${p}`)
  expect(r.ok(), `${p} -> ${r.status()}`).toBeTruthy()
  return r.json()
}

/** US$12,500 above US$1,000, two decimals below (Concern 12). */
export function usd(cents: number, signed = false): string {
  const d = Math.abs(cents) / 100
  const body = d >= 1000 ? Math.round(d).toLocaleString('en-US') : d === 0 ? '0' : d.toFixed(2)
  return `${cents < 0 ? '-' : signed && cents > 0 ? '+' : ''}US$${body}`
}

export const test = base.extend<{ consoleErrors: string[]; freshData: void; fixedClock: void }>({
  // The browser agrees with the server about today, so times made in either place sort together.
  fixedClock: [
    async ({ page }, use) => {
      await page.clock.setFixedTime(new Date(`${E2E_TODAY}T12:30:00Z`))
      await use()
    },
    { auto: true },
  ],
  freshData: [
    async ({}, use) => {
      resetData()
      await use()
    },
    { auto: true },
  ],
  // Every test fails on any console error, warning, page error or failed request.
  consoleErrors: [
    async ({ page }, use) => {
      const problems: string[] = []
      page.on('console', (m) => {
        if (['error', 'warning'].includes(m.type())) problems.push(`console ${m.type()}: ${m.text()}`)
      })
      page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
      page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()} ${r.failure()?.errorText}`))
      await use(problems)
      expect(problems, 'the browser console should stay clean').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** Start a second copy of the app (own database and ports), for tests that restart it. */
export function startApp(opts: { db: string; apiPort: number; webPort: number }) {
  const env = {
    ...process.env,
    ACCOUNTABLE_DB: opts.db,
    ACCOUNTABLE_TODAY: E2E_TODAY,
    ACCOUNTABLE_API_PORT: String(opts.apiPort),
    ACCOUNTABLE_WEB_PORT: String(opts.webPort),
  }
  const apiArgs = ['run', 'uvicorn', 'app.main:app', '--app-dir', 'backend', '--host', '127.0.0.1', '--port', String(opts.apiPort)]
  let api: ChildProcess = spawn('uv', apiArgs, { cwd: root, env, stdio: 'ignore' })
  const web = spawn(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--host', '127.0.0.1', '--bypass-lock'], {
    cwd: path.join(root, 'frontend'),
    env,
    stdio: 'ignore',
  })
  const stopProcess = (p: ChildProcess) => {
    if (p.pid && p.exitCode === null) {
      if (process.platform === 'win32') spawn('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' })
      else p.kill('SIGTERM')
    }
  }
  const waitFor = async (url: string) => {
    for (let i = 0; i < 120; i++) {
      try {
        if ((await fetch(url)).ok) return
      } catch {
        /* not up yet */
      }
      await new Promise((r) => setTimeout(r, 500))
    }
    throw new Error(`${url} did not start`)
  }
  return {
    ready: async () => {
      await waitFor(`http://127.0.0.1:${opts.apiPort}/api/health`)
      await waitFor(`http://127.0.0.1:${opts.webPort}/`)
    },
    /** Stop the API and start it again on the same database file. */
    restartApi: async () => {
      stopProcess(api)
      await new Promise((r) => setTimeout(r, 2000))
      api = spawn('uv', apiArgs, { cwd: root, env, stdio: 'ignore' })
      await waitFor(`http://127.0.0.1:${opts.apiPort}/api/health`)
    },
    stop: () => {
      stopProcess(web)
      stopProcess(api)
    },
  }
}
