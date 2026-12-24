import { expect, test } from './fixtures'
import { confirmDelete, firstColumn, openRowMenu, search } from './helpers'

test('add, search, sort, edit and delete a deal; probability follows the stage', async ({ page }) => {
  await page.goto('/deals')
  await expect(page.locator('tbody tr')).toHaveCount(35)

  // Add: probability is filled from the stage and stays editable.
  await page.getByRole('button', { name: 'Add deal' }).click()
  const drawer = page.getByRole('dialog', { name: 'Add deal' })
  await drawer.getByRole('button', { name: 'Save' }).click()
  await expect(drawer.getByText('Name is required.')).toBeVisible()
  await expect(drawer.getByText('Choose an organization.')).toBeVisible()
  await drawer.getByLabel('Name').fill('Spec deal')
  await drawer.getByLabel('Organization').selectOption({ label: 'Lumen Architects' })
  // Contact choices are limited to the organization's contacts.
  const options = await drawer.getByLabel('Main contact').locator('option').allInnerTexts()
  expect(options).toEqual(['No main contact', 'Ben Overton', 'Iris Calder'])
  await drawer.getByLabel('Main contact').selectOption({ label: 'Iris Calder' })
  await expect(drawer.getByLabel('Probability (%)')).toHaveValue('10')
  await drawer.getByLabel('Stage').selectOption({ label: 'Proposal' })
  await expect(drawer.getByLabel('Probability (%)')).toHaveValue('50')
  await drawer.getByLabel('Value (US$)').fill('25000')
  await drawer.getByLabel('Close date').fill('2026-08-01')
  await drawer.getByRole('button', { name: 'Save' }).click()
  await expect(drawer).toBeHidden()
  const row = page.getByRole('row', { name: /Spec deal/ })
  await expect(row).toContainText('Lumen Architects')
  await expect(row).toContainText('Iris Calder')
  await expect(row).toContainText('Proposal')
  await expect(row).toContainText('US$25,000')
  await expect(row).toContainText('50%')
  await expect(row).toContainText('US$12,500') // expected value
  await expect(row).toContainText('1 Aug')

  // Search covers name, organization and contact.
  for (const term of ['spec deal', 'lumen archi', 'iris calder']) {
    await search(page, 'deals').fill(term)
    await expect(page.getByRole('row', { name: /Spec deal/ })).toBeVisible()
  }
  await search(page, 'deals').fill('spec deal')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await search(page, 'deals').fill('')

  // Sort by value.
  await page.getByRole('button', { name: 'Value' }).click()
  expect((await firstColumn(page))[0]).toBe('Stock imaging')
  await page.getByRole('button', { name: 'Value' }).click()
  expect((await firstColumn(page))[0]).toBe('Platform rollout')

  // Edit: moving the stage brings the stage's probability.
  await openRowMenu(page, 'Spec deal', 'Edit')
  const edit = page.getByRole('dialog', { name: 'Edit deal' })
  await expect(edit.getByLabel('Name')).toHaveValue('Spec deal')
  await expect(edit.getByLabel('Value (US$)')).toHaveValue('25000')
  await edit.getByLabel('Stage').selectOption({ label: 'Negotiation' })
  await expect(edit.getByLabel('Probability (%)')).toHaveValue('75')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toBeHidden()
  await expect(page.getByRole('row', { name: /Spec deal/ })).toContainText('75%')
  await expect(page.getByRole('row', { name: /Spec deal/ })).toContainText('Negotiation')

  // A hand-set probability is kept when only the probability is edited.
  await openRowMenu(page, 'Spec deal', 'Edit')
  await edit.getByLabel('Probability (%)').fill('60')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('row', { name: /Spec deal/ })).toContainText('60%')
  await page.reload()
  await expect(page.getByRole('row', { name: /Spec deal.*Negotiation.*60%/ })).toBeVisible()

  // Delete.
  await openRowMenu(page, 'Spec deal', 'Delete')
  await confirmDelete(page)
  await expect(page.getByRole('row', { name: /Spec deal/ })).toHaveCount(0)
  await page.reload()
  await expect(page.locator('tbody tr')).toHaveCount(35)
})

test('a past-due open deal shows Late in the table', async ({ page }) => {
  await page.goto('/deals')
  for (const late of ['Fleet tracker pilot', 'Support retainer', 'Document automation', 'Renewal 2027']) {
    await expect(page.getByRole('row', { name: new RegExp(late) }).getByText('Late', { exact: true })).toBeVisible()
  }
  await expect(page.getByRole('row', { name: /Fleet analytics/ }).getByText('Late', { exact: true })).toHaveCount(0)
  // Won and lost deals with old close dates are not late.
  await expect(page.getByRole('row', { name: /Patient portal/ }).getByText('Late', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Late', { exact: true })).toHaveCount(4)
})

test('the deal detail page shows its links and fields', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('link', { name: 'Platform rollout' }).click()
  await expect(page.getByRole('heading', { name: 'Platform rollout', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ardent Energy', exact: true }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tom Ellery' }).first()).toBeVisible()
  await expect(page.getByText('US$120,000').first()).toBeVisible()
  await expect(page.getByText('US$60,000')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Log activity' })).toBeVisible()
})
