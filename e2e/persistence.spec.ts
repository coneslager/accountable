import fs from 'node:fs'
import path from 'node:path'
import { apiGet, expect, startApp, test } from './fixtures'

const dir = path.resolve(import.meta.dirname, '.tmp')
const db = path.join(dir, 'persist.db')
const API = 8102
const WEB = 5275

test('changes are still there after the app is restarted on the same database', async ({ page, request }) => {
  test.setTimeout(120_000)
  fs.mkdirSync(dir, { recursive: true })
  for (const f of [db, `${db}-wal`, `${db}-shm`]) fs.rmSync(f, { force: true })
  const app = startApp({ db, apiPort: API, webPort: WEB })
  try {
    await app.ready()
    const url = (p: string) => `http://127.0.0.1:${WEB}${p}`

    // Make a handful of changes through the UI.
    await page.goto(url('/organizations'))
    await page.getByRole('button', { name: 'Add organization' }).click()
    const org = page.getByRole('dialog', { name: 'Add organization' })
    await org.getByLabel('Name').fill('Persistent Co')
    await org.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('row', { name: /Persistent Co/ })).toBeVisible()

    await page.goto(url('/deals'))
    await page.getByRole('button', { name: 'Add deal' }).click()
    const deal = page.getByRole('dialog', { name: 'Add deal' })
    await deal.getByLabel('Name').fill('Persistent deal')
    await deal.getByLabel('Organization').selectOption({ label: 'Persistent Co' })
    await deal.getByLabel('Stage').selectOption({ label: 'Qualified' })
    await deal.getByLabel('Value (US$)').fill('4200')
    await deal.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('row', { name: /Persistent deal/ })).toBeVisible()

    await page.getByRole('row', { name: /Patient portal/ }).getByRole('button', { name: /Actions for/ }).click()
    await page.getByRole('menuitem', { name: 'Delete' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByRole('row', { name: /Patient portal/ })).toHaveCount(0)

    await page.goto(url('/contacts'))
    await page.getByRole('row', { name: /Tessa Raymond/ }).getByRole('link').click()
    await page.getByRole('button', { name: 'Log activity' }).click()
    const act = page.getByRole('dialog', { name: 'Log activity' })
    await act.getByLabel('Description').fill('Remember this call')
    await act.getByLabel('Follow-up date').fill('2026-06-20')
    await act.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByTestId('timeline-entry').first()).toContainText('Remember this call')

    await page.goto(url('/pipeline'))
    await page.getByTestId('deal-card').filter({ hasText: 'Persistent deal' }).focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(400)
    await page.keyboard.press('Space')
    await expect(page.getByTestId('column-proposal').getByTestId('deal-card').filter({ hasText: 'Persistent deal' })).toBeVisible()
    await expect.poll(async () => (await apiGet(request, '/deals', API)).find((d: any) => d.name === 'Persistent deal')?.stage).toBe('proposal')

    // Restart the API on the same file.
    await app.restartApi()

    // Everything is still there.
    const orgs = await apiGet<any[]>(request, '/organizations', API)
    expect(orgs.some((o) => o.name === 'Persistent Co')).toBe(true)
    const deals = await apiGet<any[]>(request, '/deals', API)
    expect(deals).toHaveLength(35) // 35 + 1 added - 1 deleted
    expect(deals.find((d) => d.name === 'Persistent deal')).toMatchObject({ stage: 'proposal', probability: 50, value_cents: 420000 })
    expect(deals.some((d) => d.name === 'Patient portal')).toBe(false)

    await page.goto(url('/deals'))
    await expect(page.getByRole('row', { name: /Persistent deal.*Proposal.*50%/ })).toBeVisible()
    await expect(page.getByRole('row', { name: /Patient portal/ })).toHaveCount(0)
    await page.goto(url('/pipeline'))
    await expect(page.getByTestId('column-proposal').getByTestId('deal-card').filter({ hasText: 'Persistent deal' })).toBeVisible()
    await page.goto(url('/dashboard'))
    await expect(page.getByTestId('follow-up').filter({ hasText: 'Remember this call' })).toBeVisible()
    // And the sample data was not put back over the top.
    await page.goto(url('/organizations'))
    await expect(page.locator('tbody tr')).toHaveCount(13)
  } finally {
    app.stop()
  }
})
