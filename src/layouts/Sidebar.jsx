import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth.js'
import { ROLE_LABELS } from '@/constants/roles.js'
import { ROUTES } from '@/constants/routes.js'

const navLinkClassName = ({ isActive }) =>
  `nav-link${isActive ? ' nav-link-active' : ''}`

export default function Sidebar() {
  const { user, can, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate(ROUTES.LOGIN, { replace: true })
  }

  return (
    <aside className="sidebar">
      <Link className="brand" to={ROUTES.ADMIN} aria-label="AquaChile Selección, inicio">
        <img className="brand-logo" src="/aquachile-logo.webp" alt="AquaChile" />
      </Link>
      <div className="sidebar-caption">GESTIÓN</div>
      <nav aria-label="Navegación principal">
        <NavLink className={navLinkClassName} to={ROUTES.ADMIN}>
          <span className="nav-indicator" aria-hidden="true" />
          Panel principal
        </NavLink>
        {can('solicitudes:crear') && (
          <NavLink className={navLinkClassName} to={ROUTES.HOME} end>
            <span className="nav-indicator" aria-hidden="true" />
            Nueva solicitud
          </NavLink>
        )}
      </nav>
      <div className="sidebar-caption">SESIÓN</div>
      {user?.nombre && (
        <p className="sidebar-user">
          {user.nombre}
          <span className="sidebar-role">{ROLE_LABELS[user.rol] ?? user.rol}</span>
          {user.demo && <span className="sidebar-demo">Datos de prueba</span>}
        </p>
      )}
      <button type="button" className="nav-link nav-button" onClick={handleLogout}>
        <span className="nav-indicator" aria-hidden="true" />
        Cerrar sesión
      </button>
    </aside>
  )
}
