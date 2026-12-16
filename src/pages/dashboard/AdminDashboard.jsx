import { useState } from 'react'
import { Link } from 'react-router-dom'
import { isOpen } from '@/constants/requestStatus.js'
import { ROUTES } from '@/constants/routes.js'
import BarList from './components/BarList.jsx'
import DashboardState from './components/DashboardState.jsx'
import MetricCard from './components/MetricCard.jsx'
import PageHeading from './components/PageHeading.jsx'
import RequestsSection from './components/RequestsSection.jsx'
import { useApiData } from './hooks/useApiData.js'
import { loadRequests } from './loadRequests.js'

const FILTERS = [
  { key: 'all', label: 'Total de solicitudes', detail: 'recibidas', matches: () => true },
  { key: 'open', label: 'Abiertas', detail: 'sin finalizar', matches: isOpen },
  {
    key: 'unassigned',
    label: 'Sin responsable',
    detail: 'por asignar',
    matches: (request) => isOpen(request) && !request.ownerId,
  },
  {
    key: 'finished',
    label: 'Finalizadas',
    detail: 'completadas',
    matches: (request) => !isOpen(request),
  },
]

function countBy(requests, getLabel) {
  const counts = new Map()
  for (const request of requests) {
    const label = getLabel(request)
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  return Array.from(counts, ([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value)
}

export default function AdminDashboard() {
  const [filterKey, setFilterKey] = useState('all')
  const { loading, error, data, retry } = useApiData(loadRequests)
  const requests = data?.requests ?? []
  const openRequests = requests.filter(isOpen)
  const activeFilter = FILTERS.find(({ key }) => key === filterKey)

  return (
    <div className="dashboard-content">
      <PageHeading eyebrow="ADMINISTRACIÓN" title="Resumen del proceso">
        Revisa qué falta asignar y cómo se reparte el trabajo.{' '}
        <Link to={ROUTES.ADMIN_TEAM}>Ver el equipo</Link>
      </PageHeading>
      <DashboardState loading={loading} error={error} onRetry={retry} />

      {data && (
        <>
          <section className="metrics-grid" aria-label="Indicadores">
            {FILTERS.map(({ key, label, detail, matches }) => (
              <MetricCard
                key={key}
                label={label}
                value={requests.filter(matches).length}
                detail={detail}
                active={filterKey === key}
                onClick={() => setFilterKey(key)}
              />
            ))}
          </section>

          <div className="panel-grid">
            <BarList
              title="Casos abiertos por responsable"
              items={countBy(openRequests, (request) => request.owner ?? 'Sin responsable')}
              emptyText="No hay casos abiertos."
            />
            <BarList
              title="Casos abiertos por familia de cargo"
              items={countBy(openRequests, (request) => request.jobFamily)}
              emptyText="No hay casos abiertos."
            />
          </div>

          <RequestsSection
            title={activeFilter.key === 'all' ? 'Todas las solicitudes' : activeFilter.label}
            note="Elige un indicador para filtrar la lista."
            requests={requests.filter(activeFilter.matches)}
            total={requests.length}
            candidateById={data.candidateById}
          />
        </>
      )}
    </div>
  )
}
