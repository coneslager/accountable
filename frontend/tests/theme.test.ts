import { createElement } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { Sidebar } from '../src/components/Layout'
import { readTheme, setTheme, THEME_KEY } from '../src/lib/theme'

const mode = () => document.documentElement.getAttribute('data-theme')
const renderSwitch = () => {
  render(createElement(MemoryRouter, null, createElement(Sidebar)))
  return screen.getByRole('switch', { name: 'Dark mode' })
}

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
})
afterEach(() => vi.restoreAllMocks())

describe('the remembered mode', () => {
  it('is light with nothing stored', () => {
    expect(readTheme()).toBe('light')
  })

  it('is light with an unknown value stored', () => {
    localStorage.setItem(THEME_KEY, 'purple')
    expect(readTheme()).toBe('light')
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
    expect(readTheme()).toBe('dark')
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
    const toggle = renderSwitch()
    expect(toggle).not.toBeChecked()
    await userEvent.setup().click(toggle)
    expect(toggle).toBeChecked()
    expect(mode()).toBe('dark')
    await userEvent.setup().click(toggle)
    expect(mode()).toBeNull()
  })
})
