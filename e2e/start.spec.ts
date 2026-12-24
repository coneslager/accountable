import { expect, test } from './fixtures'

test('opens on the dashboard with sample data on every screen', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByTestId('kpi')).toHaveCount(4)
  await expect(page.getByTestId('follow-ups').getByTestId('follow-up').first()).toBeVisible()
  await expect(page.getByTestId('recent-activity').getByTestId('timeline-entry').first()).toBeVisible()

  for (const [name, rows] of [['Organizations', 12], ['Contacts', 30], ['Deals', 35]] as const) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(rows)
  }
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pipeline' }).click()
  await expect(page.getByTestId('deal-card').first()).toBeVisible()
  for (const stage of ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']) {
    await expect(page.getByTestId(`column-${stage}`)).toBeVisible()
  }
})

test('fonts load from the app itself, with no outside requests', async ({ page, context }) => {
  const outside: string[] = []
  await context.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname
    if (host !== '127.0.0.1' && host !== 'localhost') {
      outside.push(route.request().url())
      return route.abort()
    }
    return route.continue()
  })
  await page.goto('/dashboard')
  await expect(page.getByTestId('kpi')).toHaveCount(4)
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    return {
      sans: document.fonts.check('600 16px "Instrument Sans"'),
      serif: document.fonts.check('16px "Instrument Serif"'),
      mono: document.fonts.check('400 16px "JetBrains Mono"') && document.fonts.check('600 16px "JetBrains Mono"'),
      faces: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')),
    }
  })
  expect(loaded.sans && loaded.serif && loaded.mono).toBe(true)
  expect(loaded.faces).toEqual(expect.arrayContaining(['Instrument Sans', 'Instrument Serif', 'JetBrains Mono']))
  expect(outside).toEqual([])
})
