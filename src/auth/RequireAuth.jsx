import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ROUTES } from '@/constants/routes.js'
import { useAuth } from './useAuth.js'

/** Exige sesión y, si se indica `permission`, que el rol del usuario lo tenga. */
export default function RequireAuth({ permission }) {
  const { status, can, logout } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <p role="status" className="p-8 text-sm text-gray-600">
        Verificando sesión…
      </p>
    )
  }

  if (status === 'anonymous') {
    return <Navigate to={ROUTES.LOGIN} replace state={{ from: location.pathname }} />
  }

  const allowed = !permission || can(permission)

  // Sección de otro rol: vuelve a su propio panel.
  if (!allowed && location.pathname !== ROUTES.ADMIN) {
    return <Navigate to={ROUTES.ADMIN} replace />
  }

  if (!allowed) {
    return (
      <section className="mx-auto max-w-md p-8 text-center">
        <h1 className="text-xl font-semibold">No tienes acceso a esta sección</h1>
        <p className="mt-2 text-sm text-gray-600">
          Tu rol no tiene permiso para verla. Si crees que es un error, habla con un administrador.
        </p>
        <button type="button" className="ui-button-primary mt-6 px-4 py-2.5" onClick={logout}>
          Cerrar sesión
        </button>
      </section>
    )
  }

  return <Outlet />
}
