import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeSwitch } from '../src/components/ThemeSwitch'
import { setTheme, THEME_KEY } from '../src/lib/theme'

const mode = () => document.documentElement.getAttribute('data-theme')
const renderSwitch = () => {
  render(createElement(ThemeSwitch))
  return screen.getByRole('switch', { name: 'Dark mode' })
}

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
})
afterEach(() => vi.restoreAllMocks())

// The script in index.html is what reads the stored choice, before anything is drawn.
const html = readFileSync(path.resolve(import.meta.dirname, '../index.html'), 'utf8')
const firstPaint = new Function(html.match(/<script>([\s\S]*?)<\/script>/)![1])

describe('the remembered mode', () => {
  it('is light with nothing stored', () => {
    firstPaint()
    expect(mode()).toBeNull()
  })

  it('is light with an unknown value stored', () => {
    localStorage.setItem(THEME_KEY, 'purple')
    firstPaint()
    expect(mode()).toBeNull()
  })

  it('is set on the page and stored for dark, and both are undone for light', () => {
    setTheme('dark')
    expect(mode()).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    setTheme('light')
    expect(mode()).toBeNull()
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
  })

  it('reads a stored dark back', () => {
    localStorage.setItem(THEME_KEY, 'dark')
    firstPaint()
    expect(mode()).toBe('dark')
    expect(renderSwitch()).toBeChecked()
  })
})

describe('the Dark mode switch', () => {
  it('works by click, Enter and Space, and reports on or off', async () => {
    const user = userEvent.setup()
    const toggle = renderSwitch()
    expect(toggle).not.toBeChecked()
    await user.click(toggle)
    expect(toggle).toBeChecked()
    expect(mode()).toBe('dark')
    await user.keyboard('{Enter}')
    expect(toggle).not.toBeChecked()
    expect(mode()).toBeNull()
    await user.keyboard(' ')
    expect(toggle).toBeChecked()
    expect(mode()).toBe('dark')
  })

  it('starts light and still works when storage is blocked', async () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)
    firstPaint()
    const toggle = renderSwitch()
    expect(toggle).not.toBeChecked()
    await userEvent.setup().click(toggle)
    expect(toggle).toBeChecked()
    expect(mode()).toBe('dark')
    // A second switch, as when the app finishes loading, still shows the mode the page is in.
    cleanup()
    const again = renderSwitch()
    expect(again).toBeChecked()
    await userEvent.setup().click(again)
    expect(mode()).toBeNull()
  })
})
