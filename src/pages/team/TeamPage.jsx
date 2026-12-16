import { isOpen } from '@/constants/requestStatus.js'
import { ROLE_LABELS } from '@/constants/roles.js'
import DashboardState from '@/pages/dashboard/components/DashboardState.jsx'
import PageHeading from '@/pages/dashboard/components/PageHeading.jsx'
import { useApiData } from '@/pages/dashboard/hooks/useApiData.js'
import { getRequests, getTeam } from '@/services/solicitudesService.js'

async function loadTeam(options) {
  const [team, requests] = await Promise.all([getTeam(options), getRequests(options)])
  return team.map((member) => ({
    ...member,
    openCases: requests.filter((request) => request.ownerId === member.id && isOpen(request)).length,
  }))
}

/** Equipo con acceso al sistema (solo admin). */
export default function TeamPage() {
  const { loading, error, data: team, retry } = useApiData(loadTeam)

  return (
    <div className="dashboard-content">
      <PageHeading eyebrow="ADMINISTRACIÓN" title="Equipo">
        Personas con acceso, su rol y los casos que tienen abiertos.
      </PageHeading>
      <DashboardState loading={loading} error={error} onRetry={retry} />

      {team && (
        <section className="requests-section" aria-label="Personas del equipo">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Nombre</th>
                  <th scope="col">Rol</th>
                  <th scope="col">Casos abiertos</th>
                </tr>
              </thead>
              <tbody>
                {team.map(({ id, name, role, openCases }) => (
                  <tr key={id}>
                    <td>{name}</td>
                    <td>{ROLE_LABELS[role] ?? role}</td>
                    <td>{openCases}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {team.length === 0 && <p className="empty-state">Aún no hay personas con acceso.</p>}
          </div>
        </section>
      )}
    </div>
  )
}
