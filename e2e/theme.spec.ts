import type { APIRequestContext, Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { idOf, openRowMenu } from './helpers'

const PAGE_LIGHT = 'rgb(240, 244, 245)'
const PAGE_DARK = 'rgb(4, 35, 46)'
const BLACK = 'rgb(0, 0, 0)'
const MIST = 'rgb(205, 216, 219)'

const toggle = (page: Page) => page.getByRole('switch', { name: 'Dark mode' })
const body = (page: Page) => page.locator('body')

/** Start every page load in dark mode, as if it had been chosen before. */
const startDark = (page: Page) => page.addInitScript(() => localStorage.setItem('accountable-theme', 'dark'))

async function open(page: Page, url: string) {
  await page.goto(url)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForLoadState('networkidle')
}

async function allPages(request: APIRequestContext) {
  return [
    '/dashboard',
    '/organizations',
    '/contacts',
    '/deals',
    '/pipeline',
    `/organizations/${await idOf(request, 'organizations', 'Meridian Clinics')}`,
    `/contacts/${await idOf(request, 'contacts', 'Dana Whitfield')}`,
    `/deals/${await idOf(request, 'deals', 'Platform rollout')}`,
  ]
}

/** Text inside `root` that is under 4.5:1 against what is behind it. */
function lowContrast(root: Locator) {
  return root.evaluate((top) => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    // Painting a color and reading it back copes with oklab(), color() and the rest.
    const rgba = (color: string) => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
      return [r, g, b, a / 255]
    }
    const over = (under: number[], c: number[], alpha: number) =>
      under.map((u, i) => u + (c[i] - u) * alpha) as number[]
    const lum = (c: number[]) => {
      const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    // Concern 6: white on solid Cerulean or Raspberry.
    const exceptions = ['17,138,178', '239,71,111']
    const found: string[] = []
    let checked = 0
    // What an element shows: its own text, or for a form control its value, choice or placeholder.
    const shown = (el: Element): { text: string; placeholder?: boolean } => {
      if (el instanceof HTMLSelectElement) return { text: el.selectedOptions[0]?.text ?? '' }
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        if (['checkbox', 'radio', 'hidden'].includes(el.type)) return { text: '' }
        if (el.value) return { text: el.value }
        // An empty date field still shows its day, month and year boxes.
        if (el.type === 'date') return { text: 'empty date' }
        return { text: el.placeholder, placeholder: true }
      }
      const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE)
      return {
        text: own
          .map((n) => n.textContent!.trim())
          .join(' ')
          .trim(),
      }
    }
    for (const el of [top, ...top.querySelectorAll('*')]) {
      const { text, placeholder } = shown(el)
      if (!text || el.closest('.sr-only, option, style, script, title, :disabled')) continue
      const box = el.getBoundingClientRect()
      if (!box.width || !box.height || getComputedStyle(el).visibility === 'hidden') continue
      const chain: Element[] = []
      for (let e: Element | null = el; e; e = e.parentElement) chain.unshift(e)
      let back = [255, 255, 255]
      let solid = ''
      let opacity = 1
      for (const e of chain) {
        const cs = getComputedStyle(e)
        opacity *= Number(cs.opacity)
        const bg = rgba(cs.backgroundColor)
        back = over(back, bg.slice(0, 3), bg[3] * opacity)
        if (bg[3] === 1) solid = bg.slice(0, 3).join()
      }
      const cs = getComputedStyle(el, placeholder ? '::placeholder' : null)
      const fg = rgba(el instanceof SVGElement ? cs.fill : cs.color)
      if (exceptions.includes(solid) && fg.slice(0, 3).join() === '255,255,255') continue
      const [hi, lo] = [lum(over(back, fg.slice(0, 3), fg[3] * opacity)), lum(back)].sort((a, b) => b - a)
      const ratio = (hi + 0.05) / (lo + 0.05)
      checked++
      if (ratio < 4.5) found.push(`"${text.slice(0, 40)}" ${ratio.toFixed(2)}`)
    }
    if (!checked) found.push('no text was checked')
    return found
  })
}

test('starts light, the switch turns it dark, and the choice is remembered', async ({ page }) => {
  await open(page, '/dashboard')
  await expect(toggle(page)).not.toBeChecked()
  await expect(body(page)).toHaveCSS('background-color', PAGE_LIGHT)

  await page.evaluate(() => ((window as unknown as { sameDocument: boolean }).sameDocument = true))
  await toggle(page).click()
  await expect(toggle(page)).toBeChecked()
  await expect(body(page)).toHaveCSS('background-color', PAGE_DARK)
  expect(await page.evaluate(() => (window as unknown as { sameDocument: boolean }).sameDocument)).toBe(true)

  await page.reload()
  await expect(toggle(page)).toBeChecked()
  await expect(body(page)).toHaveCSS('background-color', PAGE_DARK)

  await toggle(page).press('Space')
  await expect(body(page)).toHaveCSS('background-color', PAGE_LIGHT)
  await page.reload()
  await expect(toggle(page)).not.toBeChecked()
  await expect(body(page)).toHaveCSS('background-color', PAGE_LIGHT)
})

test('every page has the switch at the top right, and the mode carries between them', async ({ page, request }) => {
  const urls = await allPages(request)
  await open(page, urls[0])
  await toggle(page).press('Enter')
  for (const url of urls) {
    await open(page, url)
    await expect(toggle(page)).toBeChecked()
    await expect(body(page)).toHaveCSS('background-color', PAGE_DARK)
    const box = (await toggle(page).boundingBox())!
    expect(box.y, url).toBeLessThan(30)
    expect(box.x + box.width, url).toBeGreaterThan(1200)
  }
})

test('a reload in dark mode shows no light frame before the app runs', async ({ page }) => {
  await open(page, '/dashboard')
  await toggle(page).click()
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/src/main.tsx*', async (route) => {
    await held
    await route.continue()
  })
  await page.reload({ waitUntil: 'commit' })
  await expect(body(page)).toHaveCSS('background-color', PAGE_DARK)
  await expect(page.locator('#root')).toBeEmpty()
  release()
  await expect(toggle(page)).toBeChecked()
})

test('starts light even when the device prefers dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await open(page, '/dashboard')
  await expect(body(page)).toHaveCSS('background-color', PAGE_LIGHT)
  await expect(toggle(page)).not.toBeChecked()
})

test('surfaces follow the mode', async ({ page, consoleErrors }) => {
  await startDark(page)
  await open(page, '/dashboard')
  await expect(page.locator('aside')).toHaveCSS('background-color', BLACK)
  await expect(page.getByTestId('kpi').first()).toHaveCSS('background-color', BLACK)
  const chart = page.getByTestId('won-lost-chart')
  await expect(chart.locator('.recharts-cartesian-axis-tick-value').first()).toHaveCSS('fill', MIST)
  await chart.hover({ position: { x: 200, y: 100 } })
  await expect(chart.locator('.recharts-default-tooltip')).toHaveCSS('background-color', BLACK)

  await open(page, '/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  const drawer = page.getByRole('dialog')
  await expect(drawer).toHaveCSS('background-color', BLACK)
  await expect(drawer.getByLabel('Name')).toHaveCSS('background-color', 'rgb(11, 52, 68)')
  await drawer.getByRole('button', { name: 'Save' }).click()
  expect(await lowContrast(drawer)).toEqual([])
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Actions for Buyer portal' }).click()
  await expect(page.getByRole('menu')).toHaveCSS('background-color', BLACK)
  expect(await lowContrast(page.getByRole('menu'))).toEqual([])
  await page.keyboard.press('Escape')
  await openRowMenu(page, 'Buyer portal', 'Delete')
  const dialog = page.getByRole('alertdialog')
  await expect(dialog.getByRole('button', { name: 'Delete' })).toBeEnabled()
  await expect(dialog).toHaveCSS('background-color', BLACK)
  expect(await lowContrast(dialog)).toEqual([])

  await open(page, '/pipeline')
  // The New column is Sea Green at 16% over black.
  await expect(page.getByTestId('column-new')).toHaveCSS(
    'background-color',
    /^color\(srgb 0\.0037\d* 0\.134\d* 0\.100\d*\)$/,
  )

  await page.route('**/api/organizations', (route) => route.fulfill({ status: 500, json: { detail: 'It broke.' } }))
  await page.goto('/organizations')
  const error = page.getByRole('alert')
  await expect(error).toHaveCSS('background-color', BLACK)
  await expect(error).toHaveCSS('color', MIST)
  expect(await lowContrast(error)).toEqual([])
  consoleErrors.length = 0 // the failed request is the point of this last step
})

test('the loading and error screens have the switch too', async ({ page, consoleErrors }) => {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/meta', async (route) => {
    await held
    await route.fulfill({ status: 500, json: { detail: 'It broke.' } })
  })
  await page.goto('/dashboard')
  await expect(page.getByRole('status', { name: 'Loading' })).toBeVisible()
  await toggle(page).click()
  await expect(body(page)).toHaveCSS('background-color', PAGE_DARK)
  release()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(toggle(page)).toBeChecked()
  expect(await lowContrast(body(page))).toEqual([])
  consoleErrors.length = 0 // the failed request is the point of this test
})

test('text on every page reaches 4.5:1 in dark mode', async ({ page, request }) => {
  await startDark(page)
  for (const url of await allPages(request)) {
    await open(page, url)
    expect(await lowContrast(body(page)), url).toEqual([])
  }
})
