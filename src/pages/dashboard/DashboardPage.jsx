import { useState } from 'react'
import { REQUEST_STATUS, STATUS_FILTER_ALL } from '@/constants/requestStatus.js'
import DashboardState from './components/DashboardState.jsx'
import MetricCard from './components/MetricCard.jsx'
import PageHeading from './components/PageHeading.jsx'
import RequestsSection from './components/RequestsSection.jsx'
import { useApiData } from './hooks/useApiData.js'
import { loadRequests } from './loadRequests.js'

/** Panel general: lo usan los roles que no tienen uno propio. */
export default function DashboardPage() {
  const [statusFilter, setStatusFilter] = useState(STATUS_FILTER_ALL)
  const { loading, error, data, retry } = useApiData(loadRequests)
  const { candidates = [], requests = [], candidateById = {} } = data ?? {}

  const countByStatus = (status) =>
    requests.filter((request) => request.status === status).length
  const filteredRequests =
    statusFilter === STATUS_FILTER_ALL
      ? requests
      : requests.filter((request) => request.status === statusFilter)

  return (
    <div className="dashboard-content">
      <PageHeading eyebrow="RECLUTAMIENTO Y SELECCIÓN" title="Panel de gestión" />
      <DashboardState loading={loading} error={error} onRetry={retry} />

      {data && (
        <>
          <section className="metrics-grid" aria-label="Indicadores">
            <MetricCard
              label="Total de candidatos"
              value={candidates.length}
              detail="registrados"
              active={statusFilter === STATUS_FILTER_ALL}
              onClick={() => setStatusFilter(STATUS_FILTER_ALL)}
            />
            <MetricCard
              label="Solicitudes pendientes"
              value={countByStatus(REQUEST_STATUS.PENDING)}
              detail="por iniciar"
              active={statusFilter === REQUEST_STATUS.PENDING}
              onClick={() => setStatusFilter(REQUEST_STATUS.PENDING)}
            />
            <MetricCard
              label="Solicitudes en proceso"
              value={countByStatus(REQUEST_STATUS.IN_PROGRESS)}
              detail="en evaluación"
              active={statusFilter === REQUEST_STATUS.IN_PROGRESS}
              onClick={() => setStatusFilter(REQUEST_STATUS.IN_PROGRESS)}
            />
            <MetricCard
              label="Evaluaciones finalizadas"
              value={countByStatus(REQUEST_STATUS.FINISHED)}
              detail="completadas"
              active={statusFilter === REQUEST_STATUS.FINISHED}
              onClick={() => setStatusFilter(REQUEST_STATUS.FINISHED)}
            />
          </section>

          <RequestsSection
            title="Solicitudes recientes"
            note="Revisa el estado de las evaluaciones solicitadas."
            requests={filteredRequests}
            total={requests.length}
            candidateById={candidateById}
          />
        </>
      )}
    </div>
  )
}
