import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth.js'
import Icon from '@/components/Icon.jsx'
import { ROLE_LABELS } from '@/constants/roles.js'
import { ROUTES } from '@/constants/routes.js'
import { TUTORIALS } from '@/pages/tutorial/tutorials.js'

const HOME_LABELS = { admin: 'Resumen', evaluador: 'Mis evaluaciones' }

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
      <nav aria-label="Navegación principal">
        <NavLink className={navLinkClassName} to={ROUTES.ADMIN} end>
<<<<<<< HEAD
          <span className="nav-indicator" aria-hidden="true" />
          Panel principal
        </NavLink>
        <NavLink className={navLinkClassName} to={ROUTES.ADMIN_OFFERS}>
          <span className="nav-indicator" aria-hidden="true" />
          Ofertas laborales
        </NavLink>
        <NavLink className={navLinkClassName} to={ROUTES.HOME} end>
          <span className="nav-indicator" aria-hidden="true" />
          Portal público
        </NavLink>
        <NavLink className={navLinkClassName} to={ROUTES.APPLY} end>
          <span className="nav-indicator" aria-hidden="true" />
          Nueva solicitud
=======
          <Icon name="panel" />
          {HOME_LABELS[user?.rol] ?? 'Panel principal'}
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
        </NavLink>
        {can('usuarios:gestionar') && (
          <NavLink className={navLinkClassName} to={ROUTES.TEAM}>
            <Icon name="team" />
            Equipo
          </NavLink>
        )}
        {can('solicitudes:crear') && (
          <NavLink className={navLinkClassName} to={ROUTES.HOME} end>
            <Icon name="add" />
            Nueva solicitud
          </NavLink>
        )}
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
