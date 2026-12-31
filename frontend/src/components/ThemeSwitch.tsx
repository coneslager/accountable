import { useTheme } from '../lib/theme'

/** Sits in the top margin at the right, so it takes no room from the page under it. */
export function ThemeSwitch() {
  const [theme, setTheme] = useTheme()
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      className="absolute top-1 right-6 flex items-center gap-2 rounded-lg py-0.5 text-xs font-medium xl:right-[34px]"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      Dark mode
      <span className={`flex h-5 w-9 rounded-full p-0.5 ${dark ? 'justify-end bg-sea' : 'bg-ink/60'}`} aria-hidden>
        <span className={`h-4 w-4 rounded-full ${dark ? 'bg-on-fill' : 'bg-panel'}`} />
      </span>
    </button>
  )
}
