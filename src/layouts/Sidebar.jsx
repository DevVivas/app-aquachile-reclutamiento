import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth.js'
import Icon from '@/components/Icon.jsx'
import { ROLE_LABELS } from '@/constants/roles.js'
import { ROUTES } from '@/constants/routes.js'
import { TUTORIALS } from '@/pages/tutorial/tutorials.js'

const HOME_LABELS = { admin: 'Resumen', evaluador: 'Mis evaluaciones' }

// `needsData`: secciones sin datos ficticios, se ocultan con el acceso simulado.
const LINKS = [
  { to: ROUTES.ADMIN_OFFERS, icon: 'offers', label: 'Ofertas laborales', permission: 'solicitudes:gestionar', needsData: true },
  { to: ROUTES.ADMIN_CATALOG, icon: 'catalog', label: 'Cargos y rubros', permission: 'solicitudes:gestionar', needsData: true },
  { to: ROUTES.ADMIN_REPORTS, icon: 'reports', label: 'Reportes', permission: 'reportes:ver', needsData: true },
  { to: ROUTES.ADMIN_TEAM, icon: 'team', label: 'Equipo', permission: 'equipo:ver' },
  { to: ROUTES.APPLY, icon: 'add', label: 'Nueva solicitud', permission: 'solicitudes:crear' },
  { to: ROUTES.HOME, icon: 'portal', label: 'Portal público', permission: 'solicitudes:crear', needsData: true },
]

const navLinkClassName = ({ isActive }) =>
  `nav-link${isActive ? ' nav-link-active' : ''}`

export default function Sidebar() {
  const { user, can, logout } = useAuth()
  const navigate = useNavigate()
  const links = LINKS.filter(({ permission, needsData }) => can(permission) && !(needsData && user?.demo))

  const handleLogout = async () => {
    await logout()
    navigate(ROUTES.LOGIN, { replace: true })
  }

  return (
    <aside className="sidebar">
      <Link className="brand" to={ROUTES.ADMIN} aria-label="AquaChile Selección, inicio">
        <img className="brand-logo" src="/aquachile-logo.webp" alt="AquaChile" />
      </Link>
      <nav aria-label="Navegación principal">
        <NavLink className={navLinkClassName} to={ROUTES.ADMIN} end>
          <Icon name="panel" />
          {HOME_LABELS[user?.rol] ?? 'Panel principal'}
        </NavLink>
        {links.map(({ to, icon, label }) => (
          <NavLink key={to} className={navLinkClassName} to={to} end>
            <Icon name={icon} />
            {label}
          </NavLink>
        ))}
        {TUTORIALS[user?.rol] && (
          <NavLink className={navLinkClassName} to={ROUTES.TUTORIAL}>
            <Icon name="help" />
            Tutorial
          </NavLink>
        )}
      </nav>
      <div className="sidebar-session">
        {user?.nombre && (
          <p className="sidebar-user">
            {user.nombre}
            <span className="sidebar-role">{ROLE_LABELS[user.rol] ?? user.rol}</span>
            {user.demo && <span className="sidebar-demo">Datos de prueba</span>}
          </p>
        )}
        <button type="button" className="nav-link nav-button" onClick={handleLogout}>
          <Icon name="logout" />
          Cerrar sesión
        </button>
      </div>
    </aside>
  )
}
