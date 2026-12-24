import type { APIRequestContext, Locator, Page } from '@playwright/test'
import { apiGet } from './fixtures'

/** The id of the record with this name, from the API. */
export async function idOf(request: APIRequestContext, kind: 'organizations' | 'contacts' | 'deals', name: string): Promise<number> {
  const rows = await apiGet<{ id: number; name: string }[]>(request, `/${kind}`)
  const hit = rows.find((r) => r.name === name)
  if (!hit) throw new Error(`No ${kind} record named ${name}`)
  return hit.id
}

export const search = (page: Page, what: string) => page.getByPlaceholder(`Search ${what}`)

export async function openRowMenu(page: Page, name: string, item: 'Edit' | 'Delete') {
  await page.getByRole('button', { name: `Actions for ${name}` }).click()
  await page.getByRole('menuitem', { name: item }).click()
}

export async function confirmDelete(page: Page) {
  const dialog = page.getByRole('alertdialog')
  await dialog.getByRole('button', { name: 'Delete' }).click()
}

/** Names in the first column of the visible table, in order. */
export async function firstColumn(page: Page): Promise<string[]> {
  return page.locator('tbody tr td:first-child').allInnerTexts()
}

/** Drag a card with real mouse steps and drop it on the top or bottom half of another card. */
export async function dragCardOnto(page: Page, card: Locator, target: Locator, where: 'above' | 'below') {
  const from = (await card.boundingBox())!
  const to = (await target.boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 + 12, { steps: 4 })
  const x = to.x + to.width / 2
  const y = where === 'above' ? to.y + 6 : to.y + to.height - 6
  await page.mouse.move(x, y, { steps: 25 })
  await page.waitForTimeout(350)
  await page.mouse.up()
}

/** Drag a card into an empty spot at the bottom of a column. */
export async function dragCardToColumn(page: Page, card: Locator, column: Locator) {
  const from = (await card.boundingBox())!
  const to = (await column.boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 + 12, { steps: 4 })
  await page.mouse.move(to.x + to.width / 2, to.y + 70, { steps: 25 })
  await page.waitForTimeout(350)
  await page.mouse.up()
}
