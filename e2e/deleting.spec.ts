import { apiGet, expect, test } from './fixtures'
import { confirmDelete, idOf, openRowMenu } from './helpers'

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

test('an organization: asks first, shows the counts, cancel keeps everything, confirm deletes the right records', async ({ page, request }) => {
  const id = await idOf(request, 'organizations', 'Meridian Clinics')
  const impact = await apiGet(request, `/organizations/${id}/delete-impact`)
  expect(impact.deals).toBe(3)
  const contactsBefore = await apiGet<any[]>(request, '/contacts')
  const dealsBefore = await apiGet<any[]>(request, '/deals')
  const activitiesBefore = await apiGet<any[]>(request, '/activities')

  await page.goto('/organizations')
  await openRowMenu(page, 'Meridian Clinics', 'Delete')
  const dialog = page.getByRole('alertdialog', { name: 'Delete Meridian Clinics?' })
  await expect(dialog).toContainText(`This also deletes ${plural(impact.deals, 'deal')} and ${plural(impact.activities, 'activity', 'activities')}.`)
  await expect(dialog).toContainText(`${plural(impact.contacts_unlinked, 'contact')} stay, with no organization.`)
  await expect(dialog).toContainText('of the deals is won') // Concern 5: the won deal and its value are named
  await expect(dialog).toContainText('US$98,000')

  // Cancel keeps everything.
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  expect(await apiGet<any[]>(request, '/organizations')).toHaveLength(12)
  expect(await apiGet<any[]>(request, '/deals')).toHaveLength(dealsBefore.length)

  // Confirm removes the organization, its deals and their activities. Contacts stay.
  await openRowMenu(page, 'Meridian Clinics', 'Delete')
  await confirmDelete(page)
  await expect(page.getByRole('row', { name: /Meridian Clinics/ })).toHaveCount(0)
  expect(await apiGet<any[]>(request, '/organizations')).toHaveLength(11)
  const dealsAfter = await apiGet<any[]>(request, '/deals')
  expect(dealsAfter).toHaveLength(dealsBefore.length - impact.deals)
  expect(dealsAfter.some((d) => d.organization_id === id)).toBe(false)
  const contactsAfter = await apiGet<any[]>(request, '/contacts')
  expect(contactsAfter).toHaveLength(contactsBefore.length)
  const kept = contactsAfter.filter((c) => ['Aisha Bello', 'Peter Lindqvist'].includes(c.name))
  expect(kept).toHaveLength(2)
  expect(kept.every((c) => c.organization_id === null)).toBe(true)
  const activitiesAfter = await apiGet<any[]>(request, '/activities')
  expect(activitiesBefore.length - activitiesAfter.length).toBeGreaterThanOrEqual(impact.activities)
})

test('a contact: counts its activities and the deals that lose their main contact', async ({ page, request }) => {
  const id = await idOf(request, 'contacts', 'Priya Nair')
  const impact = await apiGet(request, `/contacts/${id}/delete-impact`)
  expect(impact.activities).toBeGreaterThan(0)
  expect(impact.deals_unlinked).toBe(1)
  const dealsBefore = await apiGet<any[]>(request, '/deals')

  await page.goto('/contacts')
  await openRowMenu(page, 'Priya Nair', 'Delete')
  const dialog = page.getByRole('alertdialog', { name: 'Delete Priya Nair?' })
  await expect(dialog).toContainText(`This also deletes ${plural(impact.activities, 'activity', 'activities')}.`)
  await expect(dialog).toContainText('1 deal stays, with no main contact.')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('row', { name: /Priya Nair/ })).toBeVisible()

  await openRowMenu(page, 'Priya Nair', 'Delete')
  await confirmDelete(page)
  await expect(page.getByRole('row', { name: /Priya Nair/ })).toHaveCount(0)
  const dealsAfter = await apiGet<any[]>(request, '/deals')
  expect(dealsAfter).toHaveLength(dealsBefore.length)
  const fleet = dealsAfter.find((d) => d.name === 'Fleet analytics')
  expect(fleet.contact_id).toBeNull()
  expect((await apiGet<any[]>(request, `/activities?contact_id=${id}`)).length).toBe(0)
})

test('a deal: counts its activities; the organization and contacts are untouched', async ({ page, request }) => {
  const id = await idOf(request, 'deals', 'Platform rollout')
  const impact = await apiGet(request, `/deals/${id}/delete-impact`)
  expect(impact.activities).toBeGreaterThan(0)

  await page.goto('/deals')
  await openRowMenu(page, 'Platform rollout', 'Delete')
  const dialog = page.getByRole('alertdialog', { name: 'Delete Platform rollout?' })
  await expect(dialog).toContainText(`This also deletes ${plural(impact.activities, 'activity', 'activities')}.`)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  expect(await apiGet<any[]>(request, '/deals')).toHaveLength(35)

  await openRowMenu(page, 'Platform rollout', 'Delete')
  await confirmDelete(page)
  await expect(page.getByRole('row', { name: /Platform rollout/ })).toHaveCount(0)
  expect(await apiGet<any[]>(request, '/deals')).toHaveLength(34)
  expect(await apiGet<any[]>(request, '/organizations')).toHaveLength(12)
  expect(await apiGet<any[]>(request, '/contacts')).toHaveLength(30)
})

test('deleting from a detail page asks first and returns to the list', async ({ page, request }) => {
  const id = await idOf(request, 'deals', 'Stock imaging')
  await page.goto(`/deals/${id}`)
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('alertdialog', { name: 'Delete Stock imaging?' })).toBeVisible()
  await confirmDelete(page)
  await expect(page).toHaveURL(/\/deals$/)
  await expect(page.getByRole('row', { name: /Stock imaging/ })).toHaveCount(0)
})

test('an activity asks first too', async ({ page, request }) => {
  const id = await idOf(request, 'contacts', 'Tessa Raymond')
  const before = await apiGet<any[]>(request, `/activities?contact_id=${id}`)
  await page.goto(`/contacts/${id}`)
  await page.getByRole('button', { name: `Delete ${before[0].description}` }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete this activity?' })
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  expect(await apiGet<any[]>(request, `/activities?contact_id=${id}`)).toHaveLength(before.length)
  await page.getByRole('button', { name: `Delete ${before[0].description}` }).click()
  await confirmDelete(page)
  await expect(page.getByTestId('timeline-entry')).toHaveCount(before.length - 1)
})
