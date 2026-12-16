import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth.js'
import { ROUTES } from '@/constants/routes.js'

const NAV_ITEMS = [
  { to: ROUTES.ADMIN, label: 'Dashboard', end: true },
  { to: ROUTES.ADMIN_OFFERS, label: 'Ofertas laborales', end: false },
  { to: ROUTES.ADMIN_CATALOG, label: 'Cargos y rubros', end: false },
]

export default function AdminLayout() {
  const { user, signOut } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  const handleSignOut = async () => {
    setSigningOut(true)
    await signOut()
  }

  useEffect(() => {
    if (!menuOpen) return
    const handlePointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  const displayName = user?.name || user?.email || 'Usuario'
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')

  return (
    <div className="dashboard-page">
      <img src="/barra.png" alt="" aria-hidden="true" className="block h-auto w-full" />
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand">
            <img src="/aquachile-logo.webp" alt="AquaChile" />
            <div className="brand-title">
              <strong>Reclutamiento y Selección</strong>
            </div>
          </div>
          <nav aria-label="Secciones internas" className="flex flex-wrap items-center gap-2">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-md px-3 py-1.5 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[#FDF1EC] text-[#C03F14]'
                      : 'text-[#2E3E48] hover:bg-slate-100 hover:text-[#1A252C]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="topbar-right">
          <NavLink
            to={ROUTES.HOME}
            className="hidden text-xs font-medium text-[#5A6570] underline-offset-4 hover:text-[#D94E1F] hover:underline sm:inline"
          >
            Ver portal público ↗
          </NavLink>

          <div className="user-menu" ref={menuRef}>
            <button
              type="button"
              className="user-pill user-pill-trigger"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span className="user-avatar" aria-hidden="true">
                {initials}
              </span>
              <span className="user-name">{displayName}</span>
            </button>
            {menuOpen && (
              <div className="user-dropdown" role="menu">
                <div className="user-dropdown-header">
                  <strong>{displayName}</strong>
                  {user?.email && user.email !== displayName && <span>{user.email}</span>}
                </div>
                <button
                  type="button"
                  role="menuitem"
                  className="user-dropdown-item"
                  disabled={signingOut}
                  onClick={handleSignOut}
                >
                  {signingOut ? 'Saliendo…' : 'Cerrar sesión'}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        <Outlet />
      </main>
    </div>
  )
}
