import { Navigate, Route, Routes } from 'react-router-dom'
import AuthProvider from '@/auth/AuthProvider.jsx'
import RequireAuth from '@/auth/RequireAuth.jsx'
import { ROUTES } from '@/constants/routes.js'
import AdminLayout from '@/layouts/AdminLayout.jsx'
import FormularioPage from '@/pages/formulario/FormularioPage.jsx'
import RoleDashboard from '@/pages/dashboard/RoleDashboard.jsx'
import LoginPage from '@/pages/login/LoginPage.jsx'
import TeamPage from '@/pages/team/TeamPage.jsx'
import TutorialPage from '@/pages/tutorial/TutorialPage.jsx'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Público: formulario de solicitud de evaluación */}
        <Route path={ROUTES.HOME} element={<FormularioPage />} />
        <Route path={ROUTES.LOGIN} element={<LoginPage />} />

        {/* Interno: dashboard de gestión (requiere sesión) */}
        <Route element={<RequireAuth permission="solicitudes:ver" />}>
          <Route path={ROUTES.ADMIN} element={<AdminLayout />}>
            <Route index element={<RoleDashboard />} />
            <Route path={ROUTES.TUTORIAL} element={<TutorialPage />} />
            <Route element={<RequireAuth permission="usuarios:gestionar" />}>
              <Route path={ROUTES.TEAM} element={<TeamPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
      </Routes>
    </AuthProvider>
  )
}
