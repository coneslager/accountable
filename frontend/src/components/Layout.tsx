import { NavLink, Outlet } from 'react-router-dom'
import { Briefcase, LayoutDashboard, User } from 'lucide-react'
import { useTheme } from '../lib/theme'
import { OrganizationIcon, PipelineIcon } from './NavIcons'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/organizations', label: 'Organizations', icon: OrganizationIcon },
  { to: '/contacts', label: 'Contacts', icon: User },
  { to: '/deals', label: 'Deals', icon: Briefcase },
  { to: '/pipeline', label: 'Pipeline', icon: PipelineIcon },
]

function ThemeSwitch() {
  const [theme, setTheme] = useTheme()
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      className="mt-auto flex flex-none items-center justify-between rounded-[10px] px-3 py-2.5 font-medium hover:bg-inset"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      Dark mode
      <span className={`flex h-5 w-9 rounded-full p-0.5 ${dark ? 'justify-end bg-sea' : 'bg-track'}`} aria-hidden>
        <span className="h-4 w-4 rounded-full bg-panel" />
      </span>
    </button>
  )
}

export function Sidebar() {
  return (
    <aside className="w-[232px] flex-none bg-panel">
      {/* Screen-high and sticky, so the switch stays in view on long pages. */}
      <div className="sticky top-0 flex h-screen flex-col gap-1.5 overflow-y-auto bg-panel px-3.5 py-6">
        <div className="flex items-center gap-2.5 px-2.5 pb-5 text-[18px] font-bold">
          <span className="grid h-[30px] w-[30px] place-items-center rounded-[9px] bg-sea text-on-fill">A</span>
          Accountable
        </div>
        <nav className="flex flex-col gap-1.5" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-[10px] px-3 py-2.5 ${isActive ? 'bg-sea/20 font-bold' : 'font-medium opacity-80 hover:bg-inset'}`
              }
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <ThemeSwitch />
      </div>
    </aside>
  )
}

export function Layout() {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="min-w-0 flex-1 px-6 pt-[30px] pb-10 xl:px-[34px]">
        <Outlet />
      </main>
    </div>
  )
}
