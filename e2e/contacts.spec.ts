import { apiGet, expect, test } from './fixtures'
import { confirmDelete, firstColumn, openRowMenu, search } from './helpers'

async function addContact(page: any, v: { name: string; email?: string; org?: string; status?: string; title?: string }) {
  await page.getByRole('button', { name: 'Add contact' }).click()
  const d = page.getByRole('dialog', { name: 'Add contact' })
  await d.getByLabel('Name').fill(v.name)
  if (v.email) await d.getByLabel('Email').fill(v.email)
  if (v.title) await d.getByLabel('Job title').fill(v.title)
  if (v.org) await d.getByLabel('Organization').selectOption({ label: v.org })
  if (v.status) await d.getByLabel('Status').selectOption({ label: v.status })
  await d.getByRole('button', { name: 'Save' }).click()
  await expect(d).toBeHidden()
}

test('add a lead, a qualified contact and a customer; search, sort, edit, delete', async ({ page }) => {
  await page.goto('/contacts')
  await expect(page.locator('tbody tr')).toHaveCount(30)

  await addContact(page, { name: 'Zed Freelancer', email: 'zed@example.com', title: 'Illustrator' }) // lead, no organization
  await addContact(page, { name: 'Yolanda Qualified', org: 'Cobalt Marine', status: 'Qualified' })
  await addContact(page, { name: 'Xavier Customer', org: 'Lumen Architects', status: 'Customer', email: 'xavier@lumen.example' })
  await expect(page.locator('tbody tr')).toHaveCount(33)
  await expect(page.getByRole('row', { name: /Zed Freelancer.*None.*Lead/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /Yolanda Qualified.*Cobalt Marine.*Qualified/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /Xavier Customer.*Lumen Architects.*Customer/ })).toBeVisible()

  // Search covers name, email, phone, job title and organization name.
  for (const term of ['zed free', 'zed@example', 'illustrator']) {
    await search(page, 'contacts').fill(term)
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(page.getByRole('row', { name: /Zed Freelancer/ })).toBeVisible()
  }
  await search(page, 'contacts').fill('555-0110')
  await expect(page.getByRole('row', { name: /Dana Whitfield/ })).toBeVisible()
  await search(page, 'contacts').fill('Lumen')
  await expect(page.locator('tbody tr')).toHaveCount(3) // Iris, Ben, Xavier
  await search(page, 'contacts').fill('')

  // Sort.
  await page.getByRole('button', { name: 'Name' }).click()
  expect((await firstColumn(page))[0]).toBe('Zed Freelancer')
  await page.getByRole('button', { name: 'Name' }).click()
  expect((await firstColumn(page))[0]).toBe('Aisha Bello')
  await page.getByRole('button', { name: 'Organization' }).click()
  await expect(page.getByRole('columnheader', { name: 'Organization' })).toHaveAttribute('aria-sort', 'ascending')

  // Edit.
  await openRowMenu(page, 'Zed Freelancer', 'Edit')
  const edit = page.getByRole('dialog', { name: 'Edit contact' })
  await edit.getByLabel('Status').selectOption({ label: 'Qualified' })
  await edit.getByLabel('Organization').selectOption({ label: 'Fernhill Retail' })
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('row', { name: /Zed Freelancer.*Fernhill Retail.*Qualified/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('row', { name: /Zed Freelancer.*Fernhill Retail.*Qualified/ })).toBeVisible()

  // Delete.
  await openRowMenu(page, 'Zed Freelancer', 'Delete')
  await confirmDelete(page)
  await expect(page.getByRole('row', { name: /Zed Freelancer/ })).toHaveCount(0)
  await page.reload()
  await expect(page.locator('tbody tr')).toHaveCount(32)
})

test('filter by each status, with counts', async ({ page, request }) => {
  const all = await apiGet<{ status: string }[]>(request, '/contacts')
  const count = (s: string) => all.filter((c) => c.status === s).length
  await page.goto('/contacts')
  const tabs = page.getByRole('tablist', { name: 'Filter by status' })
  await expect(tabs.getByRole('tab', { name: new RegExp(`^All ${all.length}$`) })).toBeVisible()
  for (const [label, key] of [['Lead', 'lead'], ['Qualified', 'qualified'], ['Customer', 'customer']] as const) {
    await tabs.getByRole('tab', { name: new RegExp(`^${label} ${count(key)}$`) }).click()
    await expect(page.locator('tbody tr')).toHaveCount(count(key))
    await expect(page.locator('tbody tr td:nth-child(6)')).toHaveText(Array(count(key)).fill(label))
  }
  await tabs.getByRole('tab', { name: /^All/ }).click()
  await expect(page.locator('tbody tr')).toHaveCount(all.length)
})

test('the detail page shows the organization, deals and a timeline', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('link', { name: 'Dana Whitfield' }).click()
  await expect(page.getByRole('heading', { name: 'Dana Whitfield', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ardent Energy' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Energy dashboard' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Q4 expansion' })).toBeVisible()
  await expect(page.getByTestId('timeline-entry').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Log activity' })).toBeVisible()
  await page.getByRole('link', { name: 'Ardent Energy' }).click()
  await expect(page.getByRole('heading', { name: 'Ardent Energy', level: 1 })).toBeVisible()
})
