import type { Page } from '@playwright/test'
import { apiGet, expect, test, usd } from './fixtures'
import { dragCardOnto, dragCardToColumn } from './helpers'

const card = (page: Page, name: string) => page.getByTestId('deal-card').filter({ hasText: name }).first()
const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`)
const namesIn = async (page: Page, stage: string) =>
  (await column(page, stage).getByTestId('deal-card').allInnerTexts()).map((t) => t.split('\n')[0])

async function totalsOnScreen(page: Page) {
  return {
    openValue: await page.getByTestId('open-value').innerText(),
    expected: await page.getByTestId('expected-revenue').innerText(),
    openCount: await page.getByTestId('open-count').innerText(),
    columns: Object.fromEntries(
      await Promise.all(
        ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'].map(async (s) => [
          s,
          {
            count: await page.getByTestId(`count-${s}`).innerText(),
            value: await page.getByTestId(`value-${s}`).innerText(),
            expected: (await page.getByTestId(`expected-${s}`).count()) ? await page.getByTestId(`expected-${s}`).innerText() : null,
          },
        ]),
      ),
    ),
  }
}

async function expectedFromApi(request: any) {
  const p = await apiGet(request, '/deals/pipeline')
  return {
    openValue: usd(p.totals.open_value_cents),
    expected: usd(p.totals.expected_cents),
    openCount: String(p.totals.open_count),
    columns: Object.fromEntries(
      p.columns.map((c: any) => [
        c.stage,
        { count: String(c.count), value: usd(c.value_cents), expected: c.expected_cents === null ? null : `Exp. ${usd(c.expected_cents)}` },
      ]),
    ),
  }
}

test('drag a card to another column: stage and probability change, totals move at once and match the server', async ({ page, request }) => {
  await page.goto('/pipeline')
  await expect(page.getByTestId('deal-card').first()).toBeVisible()
  const before = await totalsOnScreen(page)
  expect(before).toEqual(await expectedFromApi(request))

  await dragCardOnto(page, card(page, 'Website redesign'), card(page, 'Platform rollout'), 'above')

  // The board has already changed, with the new probability on the card.
  await expect(column(page, 'proposal').getByTestId('deal-card').first()).toContainText('Website redesign')
  await expect(card(page, 'Website redesign')).toContainText('50%')
  const during = await totalsOnScreen(page)
  expect(during.columns.new.count).toBe(String(Number(before.columns.new.count) - 1))
  expect(during.columns.proposal.count).toBe(String(Number(before.columns.proposal.count) + 1))
  expect(during.columns.proposal.value).not.toBe(before.columns.proposal.value)
  expect(during.expected).not.toBe(before.expected) // 10% became 50% of US$18,000

  // After the save and a reload the server agrees with what the board showed.
  await expect.poll(async () => (await apiGet(request, '/deals')).find((d: any) => d.name === 'Website redesign').stage).toBe('proposal')
  await page.reload()
  await expect(page.getByTestId('deal-card').first()).toBeVisible()
  expect(await totalsOnScreen(page)).toEqual(await expectedFromApi(request))
  expect(await totalsOnScreen(page)).toEqual(during)

  // The deals table shows the new stage and probability.
  await page.getByRole('link', { name: 'Deals' }).click()
  await expect(page.getByRole('row', { name: /Website redesign/ })).toContainText('Proposal')
  await expect(page.getByRole('row', { name: /Website redesign/ })).toContainText('50%')
})

test('drag within a column, at the top and the bottom; the order stays after a reload', async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 1500 }) // the whole column in view, so the mouse can reach the bottom
  await page.goto('/pipeline')
  await expect(page.getByTestId('deal-card').first()).toBeVisible()
  const original = await namesIn(page, 'new')
  expect(original.slice(0, 3)).toEqual(['Website redesign', 'Appointment reminders', 'Fleet tracker pilot'])
  const totals = await totalsOnScreen(page)

  // Up: the third card goes to the top.
  await dragCardOnto(page, card(page, 'Fleet tracker pilot'), card(page, 'Website redesign'), 'above')
  await expect.poll(() => namesIn(page, 'new')).toEqual(['Fleet tracker pilot', ...original.filter((n) => n !== 'Fleet tracker pilot')])
  expect(await totalsOnScreen(page)).toEqual(totals) // same cards, same totals

  // Down: the new first card goes to the bottom.
  const last = original[original.length - 1]
  await dragCardOnto(page, card(page, 'Fleet tracker pilot'), card(page, last), 'below')
  await expect.poll(() => namesIn(page, 'new')).toEqual(original.filter((n) => n !== 'Fleet tracker pilot').concat('Fleet tracker pilot'))

  // Middle: drop between two cards of another column.
  await dragCardOnto(page, card(page, 'Website redesign'), card(page, 'Onboarding suite'), 'below')
  await expect(column(page, 'qualified').getByTestId('deal-card').filter({ hasText: 'Website redesign' })).toBeVisible()
  const inQualified = await namesIn(page, 'qualified')
  expect(inQualified.indexOf('Website redesign')).toBeGreaterThan(0)
  expect(inQualified.indexOf('Website redesign')).toBeLessThan(inQualified.length - 1)

  const shown = { new: await namesIn(page, 'new'), qualified: await namesIn(page, 'qualified') }
  await expect.poll(async () => {
    const p = await apiGet(request, '/deals/pipeline')
    return p.columns.find((c: any) => c.stage === 'qualified').deals.map((d: any) => d.name)
  }).toEqual(shown.qualified)
  await page.reload()
  await expect(page.getByTestId('deal-card').first()).toBeVisible()
  expect(await namesIn(page, 'new')).toEqual(shown.new)
  expect(await namesIn(page, 'qualified')).toEqual(shown.qualified)
})

test('dragging into Won and Lost closes the deal', async ({ page, request }) => {
  await page.goto('/pipeline')
  await dragCardToColumn(page, card(page, 'Multi-site contract'), column(page, 'won'))
  await expect(column(page, 'won').getByTestId('deal-card').filter({ hasText: 'Multi-site contract' })).toBeVisible()
  await expect(card(page, 'Multi-site contract')).toContainText('100%')
  await dragCardToColumn(page, card(page, 'Energy dashboard'), column(page, 'lost'))
  await expect(card(page, 'Energy dashboard')).toContainText('0%')
  await expect.poll(async () => (await apiGet(request, '/deals')).filter((d: any) => ['Multi-site contract', 'Energy dashboard'].includes(d.name)).map((d: any) => d.stage).sort()).toEqual(['lost', 'won'])
  const t = await totalsOnScreen(page)
  expect(t.columns.won.expected).toBeNull()
  expect(t.columns.lost.expected).toBeNull()
  expect(t).toEqual(await expectedFromApi(request))
})

test('Add deal in a column starts at that stage, at the bottom', async ({ page, request }) => {
  await page.goto('/pipeline')
  await page.getByRole('button', { name: 'Add deal to Proposal' }).click()
  const drawer = page.getByRole('dialog', { name: 'Add deal' })
  await expect(drawer.getByLabel('Stage')).toHaveValue('proposal')
  await expect(drawer.getByLabel('Probability (%)')).toHaveValue('50')
  await drawer.getByLabel('Name').fill('Board deal')
  await drawer.getByLabel('Organization').selectOption({ label: 'Fernhill Retail' })
  await drawer.getByLabel('Value (US$)').fill('10000')
  await drawer.getByRole('button', { name: 'Save' }).click()
  await expect(drawer).toBeHidden()
  const names = await namesIn(page, 'proposal')
  expect(names[names.length - 1]).toBe('Board deal')
  expect(await totalsOnScreen(page)).toEqual(await expectedFromApi(request))

  // Won and Lost have the button too, and the page-level button starts at New.
  await expect(page.getByRole('button', { name: 'Add deal to Won' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add deal to Lost' })).toBeVisible()
  await page.getByRole('button', { name: 'Add deal', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Add deal' }).getByLabel('Stage')).toHaveValue('new')
})

test('late cards stand out', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(card(page, 'Fleet tracker pilot').getByText('Late', { exact: true })).toBeVisible()
  await expect(card(page, 'Renewal 2027').getByText('Late', { exact: true })).toBeVisible()
  await expect(card(page, 'Fleet analytics').getByText('Late', { exact: true })).toHaveCount(0)
  await expect(card(page, 'Patient portal').getByText('Late', { exact: true })).toHaveCount(0)
})

test('a card can be moved with the keyboard', async ({ page, request }) => {
  await page.goto('/pipeline')
  await card(page, 'Website redesign').focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(400)
  await page.keyboard.press('Space')
  await expect(column(page, 'qualified').getByTestId('deal-card').filter({ hasText: 'Website redesign' })).toBeVisible()
  await expect.poll(async () => (await apiGet(request, '/deals')).find((d: any) => d.name === 'Website redesign').stage).toBe('qualified')
  expect(await totalsOnScreen(page)).toEqual(await expectedFromApi(request))
})

test('a failed save puts the card back and shows a message', async ({ page, request, consoleErrors }) => {
  await page.route('**/api/deals/*/move', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ detail: 'The disk is full.' }) }))
  await page.goto('/pipeline')
  const before = await totalsOnScreen(page)
  await dragCardOnto(page, card(page, 'Website redesign'), card(page, 'Platform rollout'), 'above')
  await expect(page.getByRole('alert')).toContainText("wasn't saved")
  await expect(page.getByRole('alert')).toContainText('The disk is full.')
  await expect(column(page, 'new').getByTestId('deal-card').filter({ hasText: 'Website redesign' })).toBeVisible()
  expect(await namesIn(page, 'proposal')).not.toContain('Website redesign')
  expect(await totalsOnScreen(page)).toEqual(before)
  expect((await apiGet(request, '/deals')).find((d: any) => d.name === 'Website redesign').stage).toBe('new')
  // The 500 we caused on purpose is logged by the browser; nothing else may be.
  const expected = consoleErrors.filter((m) => /status of 500/.test(m))
  expect(expected.length).toBeGreaterThan(0)
  for (const m of expected) consoleErrors.splice(consoleErrors.indexOf(m), 1)
})
