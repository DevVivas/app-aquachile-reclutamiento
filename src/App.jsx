import { Navigate, Route, Routes } from 'react-router-dom'
import AuthProvider from '@/auth/AuthProvider.jsx'
import RequireAuth from '@/auth/RequireAuth.jsx'
import { ROUTES } from '@/constants/routes.js'
import AdminLayout from '@/layouts/AdminLayout.jsx'
import CarpetaPostulacionPage from '@/pages/carpeta/CarpetaPostulacionPage.jsx'
import CatalogoCargosRubrosPage from '@/pages/catalogo/CatalogoCargosRubrosPage.jsx'
import RoleDashboard from '@/pages/dashboard/RoleDashboard.jsx'
import GestionEquipoRolesPage from '@/pages/equipo/GestionEquipoRolesPage.jsx'
import FormularioPage from '@/pages/formulario/FormularioPage.jsx'
import LoginPage from '@/pages/login/LoginPage.jsx'
import GestionOfertasPage from '@/pages/ofertas-admin/GestionOfertasPage.jsx'
import DetalleOfertaPage from '@/pages/portal/DetalleOfertaPage.jsx'
import PortalOfertasPage from '@/pages/portal/PortalOfertasPage.jsx'
import SeguimientoPostulacionPage from '@/pages/portal/SeguimientoPostulacionPage.jsx'
import ReportesEjecutivosPage from '@/pages/reportes/ReportesEjecutivosPage.jsx'
import TutorialPage from '@/pages/tutorial/TutorialPage.jsx'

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

        {/* Interno: cada sección exige el permiso del rol */}
        <Route element={<RequireAuth permission="solicitudes:ver" />}>
          <Route path={ROUTES.ADMIN} element={<AdminLayout />}>
            <Route index element={<RoleDashboard />} />
            <Route path={ROUTES.TUTORIAL} element={<TutorialPage />} />
            <Route path={ROUTES.ADMIN_FOLDER} element={<CarpetaPostulacionPage />} />
            <Route element={<RequireAuth permission="solicitudes:gestionar" />}>
              <Route path={ROUTES.ADMIN_OFFERS} element={<GestionOfertasPage />} />
              <Route path={ROUTES.ADMIN_CATALOG} element={<CatalogoCargosRubrosPage />} />
            </Route>
            <Route element={<RequireAuth permission="reportes:ver" />}>
              <Route path={ROUTES.ADMIN_REPORTS} element={<ReportesEjecutivosPage />} />
            </Route>
            <Route element={<RequireAuth permission="equipo:ver" />}>
              <Route path={ROUTES.ADMIN_TEAM} element={<GestionEquipoRolesPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
      </Routes>
    </AuthProvider>
  )
}
