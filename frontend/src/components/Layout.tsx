import { NavLink, Outlet } from 'react-router-dom'
import { Briefcase, LayoutDashboard, User } from 'lucide-react'
import { OrganizationIcon, PipelineIcon } from './NavIcons'
import { ThemeSwitch } from './ThemeSwitch'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/organizations', label: 'Organizations', icon: OrganizationIcon },
  { to: '/contacts', label: 'Contacts', icon: User },
  { to: '/deals', label: 'Deals', icon: Briefcase },
  { to: '/pipeline', label: 'Pipeline', icon: PipelineIcon },
]

export function Sidebar() {
  return (
    <aside className="flex w-[232px] flex-none flex-col gap-1.5 bg-panel px-3.5 py-6">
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
    </aside>
  )
}

export function Layout() {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="relative min-w-0 flex-1 px-6 pt-[30px] pb-10 xl:px-[34px]">
        <ThemeSwitch />
        <Outlet />
      </main>
    </div>
  )
}
