import type { Page } from '@playwright/test'
import { apiGet, expect, test, usd } from './fixtures'
import { idOf } from './helpers'

const kpi = (page: Page, id: string) => page.getByTestId(id)

test('every figure and chart value matches the API', async ({ page, request }) => {
  const d = await apiGet(request, '/dashboard')
  await page.goto('/dashboard')
  await expect(kpi(page, 'kpi-revenue')).toHaveText(usd(d.kpis.revenue_won_cents))
  await expect(kpi(page, 'kpi-won')).toHaveText(String(d.kpis.deals_won))
  await expect(kpi(page, 'kpi-open')).toHaveText(usd(d.kpis.open_value_cents))
  await expect(kpi(page, 'kpi-expected')).toHaveText(usd(d.kpis.expected_cents))
  await expect(page.getByText(`${d.kpis.open_count} open deals`)).toBeVisible()
  const diff = d.kpis.revenue_won_cents - d.kpis.revenue_won_last_cents
  await expect(page.getByTestId('kpi').first()).toContainText(`${usd(diff, true)} on May`)

  // Charts: the line and bars have the same 12 months as the data (read from their text tables).
  const revenue = await page.getByTestId('revenue-table').locator('tr').evaluateAll((rows) => rows.map((r) => [...r.children].map((c) => c.textContent)))
  expect(revenue).toEqual(d.months.map((m: any) => [m.month, String(m.revenue_cents)]))
  const wonLost = await page.getByTestId('won-lost-table').locator('tr').evaluateAll((rows) => rows.map((r) => [...r.children].map((c) => c.textContent)))
  expect(wonLost).toEqual(d.months.map((m: any) => [m.month, String(m.won), String(m.lost)]))
  await expect(page.getByTestId('revenue-chart').locator('svg path').first()).toBeVisible()
  await expect(page.getByTestId('won-lost-chart').locator('.recharts-bar-rectangle').first()).toBeVisible()

  // Funnel: value and count for each stage.
  for (const f of d.funnel) {
    const row = page.getByTestId(`funnel-${f.stage}`)
    await expect(row).toContainText(usd(f.value_cents))
    await expect(row).toContainText(`${f.count} ${f.count === 1 ? 'deal' : 'deals'}`)
  }
  // The first bar is the full width, the others are shorter.
  const widths = await page.getByTestId('funnel').locator('[data-testid^=funnel-] .rounded-lg.px-2\\.5').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))
  expect(widths[0]).toBeGreaterThanOrEqual(Math.max(...widths))
  expect(widths[widths.length - 1]).toBeLessThan(widths[0])

  // Follow-ups and recent activity.
  await expect(page.getByTestId('follow-up')).toHaveCount(d.follow_ups.length)
  await expect(page.getByTestId('follow-ups')).toContainText(`${d.overdue_count} overdue, ${d.follow_ups.length - d.overdue_count} coming up`)
  expect(d.overdue_count).toBe(3)
  await expect(page.getByTestId('follow-ups').getByText(/^Overdue/)).toHaveCount(d.overdue_count)
  await expect(page.getByTestId('recent-activity').getByTestId('timeline-entry')).toHaveCount(10)
  await expect(page.getByTestId('recent-activity').getByTestId('timeline-entry').first()).toContainText(d.recent_activity[0].description)
  await expect(page.getByTestId('recent-activity')).toContainText(/Moved from/)
})

test('marking a deal won changes the figures', async ({ page, request }) => {
  const before = (await apiGet(request, '/dashboard')).kpis
  const id = await idOf(request, 'deals', 'Platform rollout') // US$120,000, open
  await page.goto(`/deals/${id}`)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Edit deal' })
  await edit.getByLabel('Stage').selectOption({ label: 'Won' })
  await edit.getByLabel('Close date').fill('2026-06-10') // this month
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toBeHidden()

  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(kpi(page, 'kpi-revenue')).toHaveText(usd(before.revenue_won_cents + 12000000))
  await expect(kpi(page, 'kpi-won')).toHaveText(String(before.deals_won + 1))
  await expect(kpi(page, 'kpi-open')).toHaveText(usd(before.open_value_cents - 12000000))
  const after = (await apiGet(request, '/dashboard')).kpis
  await expect(kpi(page, 'kpi-expected')).toHaveText(usd(after.expected_cents))
  expect(after.expected_cents).toBeLessThan(before.expected_cents)
})

test('a new follow-up is listed, and marking it done removes it', async ({ page, request }) => {
  const id = await idOf(request, 'contacts', 'Mei Lin')
  await page.goto('/dashboard')
  await expect(page.getByTestId('follow-up').first()).toBeVisible()
  const count = await page.getByTestId('follow-up').count()

  await page.goto(`/contacts/${id}`)
  await page.getByRole('button', { name: 'Log activity' }).click()
  const d = page.getByRole('dialog', { name: 'Log activity' })
  await d.getByLabel('Type').selectOption({ label: 'Call' })
  await d.getByLabel('Description').fill('Dashboard check call')
  await d.getByLabel('Follow-up date').fill('2026-06-17')
  await d.getByRole('button', { name: 'Save' }).click()
  await expect(d).toBeHidden()

  await page.getByRole('link', { name: 'Dashboard' }).click()
  const item = page.getByTestId('follow-up').filter({ hasText: 'Dashboard check call' })
  await expect(item).toBeVisible()
  await expect(item).toContainText('Mei Lin')
  await expect(item).toContainText('17 Jun')
  await expect(page.getByTestId('follow-up')).toHaveCount(count + 1)

  await item.getByRole('checkbox').click()
  await expect(item).toHaveCount(0)
  await expect(page.getByTestId('follow-up')).toHaveCount(count)
  await page.reload()
  await expect(page.getByTestId('follow-up').filter({ hasText: 'Dashboard check call' })).toHaveCount(0)

  // It is still in the contact's timeline, marked done.
  await page.goto(`/contacts/${id}`)
  await expect(page.getByTestId('timeline-entry').filter({ hasText: 'Dashboard check call' })).toContainText('Done')
})

test('an overdue follow-up is marked Overdue and comes first', async ({ page }) => {
  await page.goto('/dashboard')
  const items = page.getByTestId('follow-up')
  await expect(items.first()).toContainText('Overdue')
  const texts = await items.allInnerTexts()
  const lastOverdue = texts.map((t) => t.includes('Overdue')).lastIndexOf(true)
  const firstUpcoming = texts.findIndex((t) => !t.includes('Overdue'))
  expect(lastOverdue).toBeLessThan(firstUpcoming)
})
