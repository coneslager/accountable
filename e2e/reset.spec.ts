import { execSync } from 'node:child_process'
import path from 'node:path'
import { apiGet, expect, test } from './fixtures'
import { E2E_DB, E2E_TODAY } from './playwright.config'
import { idOf } from './helpers'

test('npm run seed brings back the sample data', async ({ page, request }) => {
  test.setTimeout(90_000)
  const root = path.resolve(import.meta.dirname, '..')

  // Change and delete things.
  const orgId = await idOf(request, 'organizations', 'Ardent Energy')
  expect((await request.patch(`http://127.0.0.1:8101/api/organizations/${orgId}`, { data: { name: 'Edited name' } })).ok()).toBe(true)
  const dealId = await idOf(request, 'deals', 'Platform rollout')
  expect((await request.delete(`http://127.0.0.1:8101/api/deals/${dealId}`)).status()).toBe(204)
  const contactId = await idOf(request, 'contacts', 'Mei Lin')
  expect((await request.delete(`http://127.0.0.1:8101/api/contacts/${contactId}`)).status()).toBe(204)

  await page.goto('/organizations')
  await expect(page.getByRole('row', { name: /Edited name/ })).toBeVisible()
  await page.goto('/deals')
  await expect(page.locator('tbody tr')).toHaveCount(34)

  // The documented command, pointed at the test database.
  execSync('npm run seed', { cwd: root, env: { ...process.env, ACCOUNTABLE_DB: E2E_DB, ACCOUNTABLE_TODAY: E2E_TODAY }, stdio: 'pipe' })

  await page.goto('/organizations')
  await expect(page.locator('tbody tr')).toHaveCount(12)
  await expect(page.getByRole('row', { name: /Edited name/ })).toHaveCount(0)
  await expect(page.getByRole('row', { name: /Ardent Energy/ })).toBeVisible()
  await page.goto('/deals')
  await expect(page.locator('tbody tr')).toHaveCount(35)
  await expect(page.getByRole('row', { name: /Platform rollout/ })).toBeVisible()
  await page.goto('/contacts')
  await expect(page.locator('tbody tr')).toHaveCount(30)
  expect((await apiGet<any[]>(request, '/activities')).length).toBe(60)
})
