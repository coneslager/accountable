import type { Page } from '@playwright/test'
import { apiGet, expect, test } from './fixtures'
import { idOf } from './helpers'

async function log(page: Page, v: { type: 'Note' | 'Call' | 'Email'; text: string; followUp?: string }) {
  await page.getByRole('button', { name: 'Log activity' }).click()
  const d = page.getByRole('dialog', { name: 'Log activity' })
  await d.getByLabel('Type').selectOption({ label: v.type })
  await d.getByLabel('Description').fill(v.text)
  if (v.followUp) await d.getByLabel('Follow-up date').fill(v.followUp)
  await d.getByRole('button', { name: 'Save' }).click()
  await expect(d).toBeHidden()
}

const entries = (page: Page) => page.getByTestId('timeline-entry')

test('log a note, a call and an email on a contact; edit and delete them; newest first', async ({ page, request }) => {
  const id = await idOf(request, 'contacts', 'Tessa Raymond')
  await page.goto(`/contacts/${id}`)
  await expect(entries(page).first()).toBeVisible()
  const before = await entries(page).count()

  // The description is required and the form stays open.
  await page.getByRole('button', { name: 'Log activity' }).click()
  const d = page.getByRole('dialog', { name: 'Log activity' })
  await d.getByRole('button', { name: 'Save' }).click()
  await expect(d.getByText('Description is required.')).toBeVisible()
  await d.getByRole('button', { name: 'Cancel' }).click()

  await log(page, { type: 'Note', text: 'Spec note' })
  await log(page, { type: 'Call', text: 'Spec call', followUp: '2026-06-22' })
  await log(page, { type: 'Email', text: 'Spec email' })
  await expect(entries(page)).toHaveCount(before + 3)

  // Newest first.
  await expect(entries(page).nth(0)).toContainText('Spec email')
  await expect(entries(page).nth(1)).toContainText('Spec call')
  await expect(entries(page).nth(2)).toContainText('Spec note')
  await expect(entries(page).nth(1)).toContainText('Follow-up · 22 Jun')
  await expect(entries(page).nth(1).getByRole('checkbox')).not.toBeChecked()

  // Types show as icons with a title.
  await expect(entries(page).nth(0).getByTitle('Email')).toBeVisible()
  await expect(entries(page).nth(1).getByTitle('Call')).toBeVisible()
  await expect(entries(page).nth(2).getByTitle('Note')).toBeVisible()

  // Edit.
  await page.getByRole('button', { name: 'Edit Spec note' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit activity' })
  await expect(edit.getByLabel('Description')).toHaveValue('Spec note')
  await edit.getByLabel('Description').fill('Spec note, edited')
  await edit.getByLabel('Follow-up date').fill('2026-06-18')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(entries(page).nth(2)).toContainText('Spec note, edited')
  await expect(entries(page).nth(2)).toContainText('Follow-up · 18 Jun')

  // Mark the follow-up done from the timeline.
  await entries(page).nth(2).getByRole('checkbox').click()
  await expect(entries(page).nth(2)).toContainText('Done')

  // Survives a reload.
  await page.reload()
  await expect(entries(page).nth(0)).toContainText('Spec email')
  await expect(entries(page).nth(2)).toContainText('Spec note, edited')
  await expect(entries(page).nth(2).getByRole('checkbox')).toBeChecked()

  // Delete.
  await page.getByRole('button', { name: 'Delete Spec email' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(entries(page)).toHaveCount(before + 2)
  expect((await apiGet<any[]>(request, `/activities?contact_id=${id}`)).some((a) => a.description === 'Spec email')).toBe(false)
})

test('log on a deal; a stage change adds an entry that cannot be edited', async ({ page, request }) => {
  const id = await idOf(request, 'deals', 'Scheduling app')
  await page.goto(`/deals/${id}`)
  await expect(entries(page).first()).toBeVisible()
  const before = await entries(page).count()
  await log(page, { type: 'Call', text: 'Deal call' })
  await expect(entries(page).first()).toContainText('Deal call')

  // Changing the stage in the form adds an entry to the timeline.
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Edit deal' })
  await edit.getByLabel('Stage').selectOption({ label: 'Proposal' })
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toBeHidden()
  const stageEntry = entries(page).filter({ hasText: 'Moved from Qualified to Proposal' })
  await expect(stageEntry).toHaveCount(1)
  // Newest first: the call we logged, then the stage change, then older entries from the sample data.
  await expect(entries(page).nth(0)).toContainText('Deal call')
  await expect(entries(page).nth(1)).toContainText('Moved from Qualified to Proposal')
  await expect(entries(page).nth(2)).not.toContainText('Moved from')
  await expect(entries(page)).toHaveCount(before + 2)
  await expect(stageEntry.getByRole('button', { name: /Edit/ })).toHaveCount(0)
  await expect(stageEntry.getByRole('button', { name: /Delete/ })).toHaveCount(1)

  // Moving to Won adds one too.
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await edit.getByLabel('Stage').selectOption({ label: 'Won' })
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(entries(page).nth(1)).toContainText('Moved from Proposal to Won')
  await expect(entries(page).nth(2)).toContainText('Moved from Qualified to Proposal')

  // The contact's page shows activity on deals where they are the main contact.
  await page.getByRole('link', { name: 'Sam Tallis' }).first().click()
  await expect(page.getByText('Moved from Proposal to Won')).toBeVisible()
})

test('a stage change made on the board appears in the timeline', async ({ page, request }) => {
  const id = await idOf(request, 'deals', 'Stock imaging')
  await page.goto('/pipeline')
  await page.getByTestId('deal-card').filter({ hasText: 'Stock imaging' }).focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(400)
  await page.keyboard.press('Space')
  await expect.poll(async () => (await apiGet<any[]>(request, `/activities?deal_id=${id}`)).map((a) => a.description)).toContain('Moved from New to Qualified')
  await page.goto(`/deals/${id}`)
  await expect(entries(page).first()).toContainText('Moved from New to Qualified')
})
