import fs from 'node:fs'
import path from 'node:path'
import { apiGet, expect, test } from './fixtures'
import { idOf } from './helpers'

const shots = path.resolve(import.meta.dirname, '.tmp', 'screens')

test('every screen fits at 1280px and 1024px, and screenshots are saved for the walkthrough', async ({ page, request }) => {
  test.setTimeout(120_000)
  fs.mkdirSync(shots, { recursive: true })
  const org = await idOf(request, 'organizations', 'Meridian Clinics')
  const contact = await idOf(request, 'contacts', 'Dana Whitfield')
  const deal = await idOf(request, 'deals', 'Platform rollout')
  const screens: [string, string][] = [
    ['dashboard', '/dashboard'],
    ['organizations', '/organizations'],
    ['contacts', '/contacts'],
    ['deals', '/deals'],
    ['pipeline', '/pipeline'],
    ['organization-detail', `/organizations/${org}`],
    ['contact-detail', `/contacts/${contact}`],
    ['deal-detail', `/deals/${deal}`],
  ]
  expect((await apiGet<any[]>(request, '/deals')).length).toBe(35)

  for (const width of [1280, 1024]) {
    await page.setViewportSize({ width, height: 900 })
    for (const [name, url] of screens) {
      await page.goto(url)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(300)

      const m = await page.evaluate(() => {
        const doc = document.documentElement
        const clipped: string[] = []
        for (const el of document.querySelectorAll<HTMLElement>('main *')) {
          const cs = getComputedStyle(el)
          if (el.closest('[aria-label="Value by stage"]') || el.closest('.recharts-wrapper') || el.closest('.sr-only')) continue
          const clips = ['hidden', 'clip'].includes(cs.overflowX)
          if (clips && cs.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 1) clipped.push(`${el.tagName}.${el.className} ${el.scrollWidth}>${el.clientWidth} "${(el.textContent || '').slice(0, 30)}"`)
        }
        return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, clipped }
      })
      // No horizontal scroll on the page. (The pipeline board scrolls inside its own frame below 1280px.)
      expect(m.scrollWidth, `${name} at ${width}px scrolls sideways`).toBeLessThanOrEqual(m.clientWidth)
      expect(m.clipped, `${name} at ${width}px clips content`).toEqual([])

      // Below 1280px a wide table (the deals table, for one) scrolls inside its own panel, not the page.
      if (width >= 1280) {
        const tableScrolls = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-testid="table-panel"]')].some((el) => el.scrollWidth > el.clientWidth + 1))
        expect(tableScrolls, `${name} table scrolls sideways at ${width}px`).toBe(false)
      }

      if (name === 'pipeline') {
        const board = await page.evaluate(() => {
          const grid = document.querySelector('[data-testid="column-new"]')!.parentElement!
          const frame = grid.parentElement!
          return { grid: grid.scrollWidth, frame: frame.clientWidth, frameScrolls: frame.scrollWidth > frame.clientWidth + 1 }
        })
        if (width >= 1280) expect(board.frameScrolls, 'the six columns fit at 1280px').toBe(false)
        else expect(board.frameScrolls, 'the board scrolls sideways below 1280px').toBe(true)
      }
      await page.screenshot({ path: path.join(shots, `${name}-${width}.png`), fullPage: true })
    }
  }
})
