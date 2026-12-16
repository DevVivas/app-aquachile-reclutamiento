import { useState } from 'react'
import { isOpen, REQUEST_STATUS, STATUS_FILTER_ALL } from '@/constants/requestStatus.js'
import { waitingTime } from '@/utils/waitingTime.js'
import DashboardState from './components/DashboardState.jsx'
import MetricCard from './components/MetricCard.jsx'
import PageHeading from './components/PageHeading.jsx'
import RequestsSection from './components/RequestsSection.jsx'
import StatusBadge from './components/StatusBadge.jsx'
import TemplatesPanel from './components/TemplatesPanel.jsx'
import { useApiData } from './hooks/useApiData.js'
import { loadRequests } from './loadRequests.js'

const METRICS = [
  { status: STATUS_FILTER_ALL, label: 'Mis casos', detail: 'asignados' },
  { status: REQUEST_STATUS.PENDING, label: 'Por iniciar', detail: 'pendientes' },
  { status: REQUEST_STATUS.IN_PROGRESS, label: 'En curso', detail: 'en evaluación' },
  { status: REQUEST_STATUS.FINISHED, label: 'Finalizados', detail: 'completados' },
]

// Primero los casos abiertos y, entre ellos, los que llevan más tiempo esperando.
function byPriority(a, b) {
  return Number(isOpen(b)) - Number(isOpen(a)) || a.requestedAt.localeCompare(b.requestedAt)
}

function NextCase({ request, candidateName }) {
  return (
    <section className="panel">
      <h2>Tu próximo caso</h2>
      {request ? (
        <div className="next-case">
          <p className="next-case-name">{candidateName}</p>
          <p>
            {request.jobTitle} · {request.jobFamily}
          </p>
          <p className="next-case-meta">
            <StatusBadge status={request.status} />
            {waitingTime(request.requestedAt)}
          </p>
        </div>
      ) : (
        <p className="panel-empty">No tienes casos abiertos. Aquí verás el próximo que te asignen.</p>
      )}
    </section>
  )
}

export default function EvaluatorDashboard() {
  const [statusFilter, setStatusFilter] = useState(STATUS_FILTER_ALL)
  const { loading, error, data, retry } = useApiData(loadRequests)
  const requests = (data?.requests ?? []).toSorted(byPriority)
  const withStatus = (status) =>
    status === STATUS_FILTER_ALL ? requests : requests.filter((request) => request.status === status)
  const nextCase = requests.find(isOpen)

  return (
    <div className="dashboard-content">
      <PageHeading eyebrow="EVALUACIÓN PSICOLABORAL" title="Mis evaluaciones">
        Los casos que llevan más tiempo esperando aparecen primero.
      </PageHeading>
      <DashboardState loading={loading} error={error} onRetry={retry} />

      {data && (
        <>
          <section className="metrics-grid" aria-label="Indicadores">
            {METRICS.map(({ status, label, detail }) => (
              <MetricCard
                key={status}
                label={label}
                value={withStatus(status).length}
                detail={detail}
                active={statusFilter === status}
                onClick={() => setStatusFilter(status)}
              />
            ))}
          </section>

          <div className="panel-grid">
            <NextCase
              request={nextCase}
              candidateName={data.candidateById[nextCase?.candidateId]?.name ?? 'Candidato'}
            />
            <TemplatesPanel />
          </div>

          <RequestsSection
            title="Casos asignados"
            note="Elige un indicador para filtrar la lista."
            requests={withStatus(statusFilter)}
            total={requests.length}
            candidateById={data.candidateById}
            showOwner={false}
          />
        </>
      )}
    </div>
  )
}
