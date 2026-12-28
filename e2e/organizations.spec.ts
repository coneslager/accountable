import { expect, test } from './fixtures'
import { confirmDelete, firstColumn, openRowMenu, search } from './helpers'

test('add, search, sort, edit and delete an organization', async ({ page }) => {
  await page.goto('/organizations')
  await expect(page.locator('tbody tr')).toHaveCount(12)

  // Add. Name is required, and the form stays open with what was typed.
  await page.getByRole('button', { name: 'Add organization' }).click()
  const drawer = page.getByRole('dialog', { name: 'Add organization' })
  await drawer.getByLabel('Industry').fill('Textiles')
  await drawer.getByRole('button', { name: 'Save' }).click()
  await expect(drawer.getByText('Name is required.')).toBeVisible()
  await expect(drawer.getByLabel('Industry')).toHaveValue('Textiles')
  await drawer.getByLabel('Name').fill('Zephyr Textiles')
  await drawer.getByLabel('Website').fill('zephyrtextiles.example')
  await drawer.getByLabel('Notes').fill('Met at the autumn fair.')
  await drawer.getByRole('button', { name: 'Save' }).click()
  await expect(drawer).toBeHidden()
  await expect(page.locator('tbody tr')).toHaveCount(13)

  // Search covers name, industry and website.
  for (const term of ['zephyr', 'textiles', 'zephyrtextiles.example']) {
    await search(page, 'organizations').fill(term)
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(page.getByRole('row', { name: /Zephyr Textiles/ })).toBeVisible()
  }
  await search(page, 'organizations').fill('no such company')
  await expect(page.getByTestId('no-matches')).toBeVisible()
  await search(page, 'organizations').fill('')

  // Sort by clicking the heading.
  const nameHeading = page.getByRole('columnheader', { name: 'Name' })
  await expect(nameHeading).toHaveAttribute('aria-sort', 'ascending')
  await page.getByRole('button', { name: 'Name' }).click()
  await expect(nameHeading).toHaveAttribute('aria-sort', 'descending')
  expect((await firstColumn(page))[0]).toBe('Zephyr Textiles')
  await page.getByRole('button', { name: 'Name' }).click()
  expect((await firstColumn(page))[0]).toBe('Ardent Energy')
  await page.getByRole('button', { name: 'Contacts' }).click()
  await expect(page.getByRole('columnheader', { name: 'Contacts' })).toHaveAttribute('aria-sort', 'ascending')

  // Edit.
  await openRowMenu(page, 'Zephyr Textiles', 'Edit')
  const edit = page.getByRole('dialog', { name: 'Edit organization' })
  await expect(edit.getByLabel('Name')).toHaveValue('Zephyr Textiles')
  await edit.getByLabel('Industry').fill('Fabrics')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toBeHidden()
  await expect(page.getByRole('row', { name: /Zephyr Textiles.*Fabrics/ })).toBeVisible()

  // Still there after a reload.
  await page.reload()
  await expect(page.getByRole('row', { name: /Zephyr Textiles.*Fabrics/ })).toBeVisible()

  // Delete.
  await openRowMenu(page, 'Zephyr Textiles', 'Delete')
  await expect(page.getByRole('alertdialog', { name: 'Delete Zephyr Textiles?' })).toBeVisible()
  await confirmDelete(page)
  await expect(page.getByRole('row', { name: /Zephyr Textiles/ })).toHaveCount(0)
  await page.reload()
  await expect(page.locator('tbody tr')).toHaveCount(12)
})

test('the detail page shows contacts and deals, and edits persist', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('link', { name: 'Meridian Clinics' }).click()
  await expect(page.getByRole('heading', { name: 'Meridian Clinics', level: 1 })).toBeVisible()
  const contacts = page.locator('section', { has: page.getByRole('heading', { name: 'Contacts', exact: true }) })
  await expect(contacts.getByRole('link', { name: 'Aisha Bello' })).toBeVisible()
  await expect(contacts.getByRole('link', { name: 'Peter Lindqvist' })).toBeVisible()
  const deals = page.locator('section', { has: page.getByRole('heading', { name: 'Deals', exact: true }) })
  for (const deal of ['Data migration', 'Multi-site contract', 'Patient portal']) {
    await expect(deals.getByRole('link', { name: deal, exact: true })).toBeVisible()
  }
  await expect(page.locator('section', { has: page.getByRole('heading', { name: 'Activity', exact: true }) }).getByTestId('timeline-entry').first()).toBeVisible()

  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const drawer = page.getByRole('dialog', { name: 'Edit organization' })
  await drawer.getByLabel('Notes').fill('Renewal due in the spring.')
  await drawer.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Renewal due in the spring.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Renewal due in the spring.')).toBeVisible()
})
