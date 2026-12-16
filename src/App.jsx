import { Navigate, Route, Routes } from 'react-router-dom'
import AuthProvider from '@/auth/AuthProvider.jsx'
import RequireAuth from '@/auth/RequireAuth.jsx'
import { ROUTES } from '@/constants/routes.js'
import AdminLayout from '@/layouts/AdminLayout.jsx'
<<<<<<< HEAD
import CarpetaPostulacionPage from '@/pages/carpeta/CarpetaPostulacionPage.jsx'
import CatalogoCargosRubrosPage from '@/pages/catalogo/CatalogoCargosRubrosPage.jsx'
import DashboardPage from '@/pages/dashboard/DashboardPage.jsx'
import GestionEquipoRolesPage from '@/pages/equipo/GestionEquipoRolesPage.jsx'
import FormularioPage from '@/pages/formulario/FormularioPage.jsx'
import LoginPage from '@/pages/login/LoginPage.jsx'
import GestionOfertasPage from '@/pages/ofertas-admin/GestionOfertasPage.jsx'
import DetalleOfertaPage from '@/pages/portal/DetalleOfertaPage.jsx'
import PortalOfertasPage from '@/pages/portal/PortalOfertasPage.jsx'
import SeguimientoPostulacionPage from '@/pages/portal/SeguimientoPostulacionPage.jsx'
import ReportesEjecutivosPage from '@/pages/reportes/ReportesEjecutivosPage.jsx'
=======
import FormularioPage from '@/pages/formulario/FormularioPage.jsx'
import RoleDashboard from '@/pages/dashboard/RoleDashboard.jsx'
import LoginPage from '@/pages/login/LoginPage.jsx'
import TeamPage from '@/pages/team/TeamPage.jsx'
import TutorialPage from '@/pages/tutorial/TutorialPage.jsx'
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Público: portal de ofertas, detalle, postulación y seguimiento de avance */}
        <Route path={ROUTES.HOME} element={<PortalOfertasPage />} />
        <Route path={ROUTES.OFFER_DETAIL} element={<DetalleOfertaPage />} />
        <Route path={ROUTES.APPLY} element={<FormularioPage />} />
        <Route path={ROUTES.TRACKING} element={<SeguimientoPostulacionPage />} />
        <Route path={ROUTES.LOGIN} element={<LoginPage />} />

<<<<<<< HEAD
        {/* Interno: dashboard, ofertas, catálogo, reportes ejecutivos, equipo RBAC y carpeta privada */}
        <Route element={<RequireAuth />}>
          <Route path={ROUTES.ADMIN} element={<AdminLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="ofertas" element={<GestionOfertasPage />} />
            <Route path="catalogo" element={<CatalogoCargosRubrosPage />} />
            <Route path="reportes" element={<ReportesEjecutivosPage />} />
            <Route path="equipo" element={<GestionEquipoRolesPage />} />
            <Route path="solicitudes/:id/carpeta" element={<CarpetaPostulacionPage />} />
=======
        {/* Interno: dashboard de gestión (requiere sesión) */}
        <Route element={<RequireAuth permission="solicitudes:ver" />}>
          <Route path={ROUTES.ADMIN} element={<AdminLayout />}>
            <Route index element={<RoleDashboard />} />
            <Route path={ROUTES.TUTORIAL} element={<TutorialPage />} />
            <Route element={<RequireAuth permission="usuarios:gestionar" />}>
              <Route path={ROUTES.TEAM} element={<TeamPage />} />
            </Route>
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
          </Route>
        </Route>

        <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
      </Routes>
    </AuthProvider>
  )
}
