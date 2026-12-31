import { useState } from 'react'

export type Theme = 'light' | 'dark'

/** Also read by the script in index.html, which sets the mode before anything is drawn. */
export const THEME_KEY = 'accountable-theme'

/** The remembered mode. Light if nothing usable is stored. */
export function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function setTheme(theme: Theme) {
  if (theme === 'dark') document.documentElement.dataset.theme = 'dark'
  else delete document.documentElement.dataset.theme
  try {
    if (theme === 'dark') localStorage.setItem(THEME_KEY, theme)
    else localStorage.removeItem(THEME_KEY)
  } catch {
    // Storage is blocked, so the choice lasts for this visit only.
  }
}

export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setState] = useState(readTheme)
  const change = (next: Theme) => {
    setTheme(next)
    setState(next)
  }
  return [theme, change]
}
