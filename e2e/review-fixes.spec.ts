import { apiGet, expect, test } from './fixtures'
import { idOf, openRowMenu } from './helpers'
import { E2E_API_PORT } from './playwright.config'

test('editing a contact from the table shows their organization and keeps it', async ({ page, request }) => {
  await page.goto('/contacts')
  await openRowMenu(page, 'Dana Whitfield', 'Edit')
  const edit = page.getByRole('dialog', { name: 'Edit contact' })
  const select = edit.getByLabel('Organization')
  await expect(select.locator('option:checked')).toHaveText('Ardent Energy')
  await select.focus()
  await edit.getByLabel('Status', { exact: true }).focus()
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toBeHidden()
  const contacts = await apiGet<{ name: string; organization_name: string }[]>(request, '/contacts')
  expect(contacts.find((c) => c.name === 'Dana Whitfield')!.organization_name).toBe('Ardent Energy')
})

test('funnel bars are as long as their share', async ({ page, request }) => {
  const { funnel } = await apiGet(request, '/dashboard')
  await page.goto('/dashboard')
  const bars = page.getByTestId('funnel-bar')
  await expect(bars).toHaveCount(funnel.length)
  const shares = await bars.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width / e.parentElement!.getBoundingClientRect().width))
  shares.forEach((s, i) => expect(s).toBeCloseTo(funnel[i].share, 1))
})

test('an activity can be linked to a contact and a deal, and edited from the organization page', async ({ page, request }) => {
  const contact = await idOf(request, 'contacts', 'Dana Whitfield')
  const deal = await idOf(request, 'deals', 'Energy dashboard')
  await page.goto(`/contacts/${contact}`)
  await page.getByRole('button', { name: 'Log activity' }).click()
  const log = page.getByRole('dialog', { name: 'Log activity' })
  await log.getByLabel('Description').fill('Linked both ways')
  await log.getByLabel('Deal').selectOption(String(deal))
  await log.getByRole('button', { name: 'Save' }).click()
  await expect(log).toBeHidden()
  const acts = await apiGet<{ description: string; contact_id: number; deal_id: number }[]>(request, `/activities?deal_id=${deal}`)
  expect(acts.find((a) => a.description === 'Linked both ways')!.contact_id).toBe(contact)

  await page.goto(`/organizations/${await idOf(request, 'organizations', 'Ardent Energy')}`)
  await page.getByRole('button', { name: 'Edit Linked both ways' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit activity' })
  await expect(edit.getByLabel('Deal')).toHaveValue(String(deal))
  await edit.getByLabel('Description').fill('Edited from the organization')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('button', { name: 'Delete Edited from the organization' })).toBeVisible()
})

test('empty lists offer to add what is missing', async ({ page, request }) => {
  const post = async (path: string, data: object) =>
    (await request.post(`http://127.0.0.1:${E2E_API_PORT}/api${path}`, { data })).json()
  const org = await post('/organizations', { name: 'Blank Co' })
  const person = await post('/contacts', { name: 'Solo Person' })

  await page.goto(`/contacts/${person.id}`)
  await page.getByRole('button', { name: 'Add deal' }).click()
  const deal = page.getByRole('dialog', { name: 'Add deal' })
  await deal.getByLabel('Name').fill('From a contact')
  await deal.getByLabel('Organization').selectOption(String(org.id))
  await expect(deal.getByLabel('Main contact')).toHaveValue(String(person.id))
  await deal.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('link', { name: 'From a contact' })).toBeVisible()

  await page.goto(`/organizations/${org.id}`)
  await page.getByRole('button', { name: 'Log activity' }).last().click()
  const log = page.getByRole('dialog', { name: 'Log activity' })
  await expect(log.getByLabel('Deal').locator('option')).toHaveCount(2)
  await log.getByLabel('Description').fill('First contact')
  await log.getByLabel('Deal').selectOption({ label: 'From a contact, Blank Co' })
  await log.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('button', { name: 'Delete First contact' })).toBeVisible()
})

test('an empty dashboard offers to log activity', async ({ page, request }) => {
  const activities = await apiGet<{ id: number }[]>(request, '/activities')
  for (const a of activities) await request.delete(`http://127.0.0.1:${E2E_API_PORT}/api/activities/${a.id}`)
  await page.goto('/dashboard')
  await page.getByTestId('follow-ups').getByRole('button', { name: 'Add follow-up' }).click()
  await expect(page.getByRole('dialog', { name: 'Log activity' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.getByTestId('recent-activity').getByRole('button', { name: 'Log activity' }).click()
  await expect(page.getByRole('dialog', { name: 'Log activity' })).toBeVisible()
})
