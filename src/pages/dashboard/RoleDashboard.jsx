import { useAuth } from '@/auth/useAuth.js'
import AdminDashboard from './AdminDashboard.jsx'
import DashboardPage from './DashboardPage.jsx'
import EvaluatorDashboard from './EvaluatorDashboard.jsx'

/** Elige el panel según el rol. Para agregar otro (p. ej. jefatura), súmalo aquí. */
export default function RoleDashboard() {
  const { user } = useAuth()

  switch (user?.rol) {
    case 'admin':
      return <AdminDashboard />
    case 'evaluador':
      return <EvaluatorDashboard />
    default:
      return <DashboardPage />
  }
}
