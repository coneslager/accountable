import path from 'node:path'
import { defineConfig } from '@playwright/test'

const root = path.resolve(import.meta.dirname, '..')
export const E2E_API_PORT = 8101
export const E2E_WEB_PORT = 5274
export const E2E_DB = path.join(root, 'e2e', '.tmp', 'e2e.db')
export const E2E_TODAY = '2026-06-15'

const env = {
  ACCOUNTABLE_DB: E2E_DB,
  ACCOUNTABLE_TODAY: E2E_TODAY,
  ACCOUNTABLE_API_PORT: String(E2E_API_PORT),
  ACCOUNTABLE_WEB_PORT: String(E2E_WEB_PORT),
}

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  outputDir: path.join(root, 'test-results'),
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  // On CI, also write the HTML report that the workflow uploads when a run fails.
  reporter: process.env.CI
    ? [['list'], ['html', { outputFolder: path.join(root, 'playwright-report'), open: 'never' }]]
    : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${E2E_WEB_PORT}`,
    channel: 'chrome',
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
  },
  // The app starts itself against a throwaway database, so `npm test` needs nothing else running.
  webServer: [
    {
      command: 'node e2e/start-api.mjs',
      cwd: root,
      url: `http://127.0.0.1:${E2E_API_PORT}/api/health`,
      env,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `node ../node_modules/vite/bin/vite.js --host 127.0.0.1 --bypass-lock`,
      cwd: path.join(root, 'frontend'),
      url: `http://127.0.0.1:${E2E_WEB_PORT}/`,
      env,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
})
