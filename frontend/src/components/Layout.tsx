import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { Wallet, LayoutDashboard, List, PlusCircle, LogOut, PiggyBank, Repeat, Upload, Menu, X } from 'lucide-react'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/expenses', label: 'Expenses', icon: List },
  { to: '/add', label: 'Add Expense', icon: PlusCircle },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/recurring', label: 'Recurring', icon: Repeat },
  { to: '/import', label: 'Import', icon: Upload },
]

export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const firstRender = useRef(true)
  const [menuOpen, setMenuOpen] = useState(false)

  // after client-side navigation, move focus to the new page's heading so screen readers announce it
  useEffect(() => {
    setMenuOpen(false)
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    const timer = setTimeout(() => {
      const target: HTMLElement | null = mainRef.current?.querySelector('h1') ?? mainRef.current
      if (!target) return
      target.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: true })
    }, 50)
    return () => clearTimeout(timer)
  }, [pathname])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <a href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-lg focus:text-sky-800 focus:font-medium">
        Skip to main content
      </a>
      <div className="md:w-56 md:shrink-0 bg-white border-b md:border-b-0 md:border-r border-gray-200 flex flex-col">
        <div className="px-4 md:px-6 py-3 md:py-5 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wallet size={22} className="text-sky-700" aria-hidden="true" />
            <span className="font-bold text-gray-900 text-lg">Expenses</span>
          </div>
          <button type="button" onClick={() => setMenuOpen(o => !o)} aria-expanded={menuOpen} aria-controls="main-menu"
            className="md:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-gray-700 border border-gray-300">
            {menuOpen ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
            Menu
          </button>
        </div>
        <div id="main-menu" className={`${menuOpen ? 'flex' : 'hidden'} md:flex flex-1 flex-col`}>
        <nav aria-label="Main" className="flex-1 px-3 py-4">
          <ul className="space-y-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition ${
                      isActive ? 'bg-sky-50 text-sky-800' : 'text-gray-700 hover:bg-gray-50'
                    }`
                  }
                >
                  <Icon size={18} aria-hidden="true" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="px-3 py-4 border-t border-gray-100">
          <p className="px-3 py-2 text-xs text-gray-600 font-medium truncate">Signed in as {user?.name}</p>
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-red-50 hover:text-red-700 transition"
          >
            <LogOut size={18} aria-hidden="true" />
            Sign Out
          </button>
        </div>
        </div>
      </div>
      <main id="main" ref={mainRef} tabIndex={-1} className="flex-1 min-w-0 overflow-auto p-4 md:p-8 focus:outline-none">
        {children}
      </main>
    </div>
  )
}
