import { NavLink, Outlet } from 'react-router-dom'
import useAuth from '@/auth/useAuth.js'
import { ROUTES } from '@/constants/routes.js'

export default function AdminLayout() {
  const { user, signOut } = useAuth()

  return (
    <div className="dashboard-layout">
      <img src="/barra.png" alt="" aria-hidden="true" className="block h-auto w-full" />

      <header className="dashboard-topbar">
        <div className="flex flex-wrap items-center gap-6">
          <div className="dashboard-brand">
            <img src="/aquachile-logo.webp" alt="AquaChile" className="dashboard-logo" />
            <div>
              <p className="dashboard-brand-kicker">GESTIÓN DE TALENTO</p>
              <p className="dashboard-brand-title">Portal de Reclutamiento y Evaluaciones</p>
            </div>
          </div>

          <nav aria-label="Navegación interna" className="flex flex-wrap items-center gap-2">
            <NavLink
              to={ROUTES.ADMIN}
              end
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-[#FDF1EC] text-[#C03F14]'
                    : 'text-[#2E3E48] hover:bg-slate-100 hover:text-[#1A252C]'
                }`
              }
            >
              Solicitudes
            </NavLink>
            <NavLink
              to={ROUTES.ADMIN_OFFERS}
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-[#FDF1EC] text-[#C03F14]'
                    : 'text-[#2E3E48] hover:bg-slate-100 hover:text-[#1A252C]'
                }`
              }
            >
              Ofertas laborales
            </NavLink>
            <NavLink
              to={ROUTES.ADMIN_CATALOG}
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-[#FDF1EC] text-[#C03F14]'
                    : 'text-[#2E3E48] hover:bg-slate-100 hover:text-[#1A252C]'
                }`
              }
            >
              Catálogo cargos y rubros
            </NavLink>
            <NavLink
              to={ROUTES.ADMIN_REPORTS}
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-[#FDF1EC] text-[#C03F14]'
                    : 'text-[#2E3E48] hover:bg-slate-100 hover:text-[#1A252C]'
                }`
              }
            >
              Reportes ejecutivos
            </NavLink>
            <NavLink
              to={ROUTES.ADMIN_TEAM}
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-[#FDF1EC] text-[#C03F14]'
                    : 'text-[#2E3E48] hover:bg-slate-100 hover:text-[#1A252C]'
                }`
              }
            >
              Equipo y roles
            </NavLink>
            <a
              href={ROUTES.HOME}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md px-3 py-1.5 text-sm font-medium text-[#5A6570] hover:text-[#D94E1F]"
            >
              Portal público ↗
            </a>
          </nav>
        </div>

        <div className="dashboard-user">
          <div className="dashboard-user-info">
            <span className="dashboard-user-name">{user?.name || user?.email}</span>
            {user?.role && <span className="dashboard-user-role">{user.role}</span>}
          </div>
          <button type="button" onClick={signOut} className="dashboard-signout">
            Cerrar sesión
          </button>
        </div>
      </header>

      <main className="dashboard-main">
        <Outlet />
      </main>
    </div>
  )
}
