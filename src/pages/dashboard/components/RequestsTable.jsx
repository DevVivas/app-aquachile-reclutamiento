import { Link } from 'react-router-dom'
import StatusBadge from './StatusBadge.jsx'
import { formatDate } from '@/utils/formatDate.js'

export default function RequestsTable({ requests, candidateById, hasAny, showOwner = true }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">Código</th>
            <th scope="col">Candidato</th>
            <th scope="col">Cargo</th>
            <th scope="col">Familia de cargo</th>
            {showOwner && <th scope="col">Responsable</th>}
            <th scope="col">Fecha de solicitud</th>
            <th scope="col">Estado</th>
            <th scope="col">Carpeta</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => (
            <tr key={request.id}>
              <td>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-[#2E3E48]">
                  {request.folderCode || '—'}
                </span>
              </td>
              <td>{candidateById[request.candidateId]?.name ?? 'Candidato'}</td>
              <td>{request.jobTitle}</td>
              <td>{request.jobFamily}</td>
              {showOwner && <td>{request.owner || 'Sin asignar'}</td>}
              <td>{formatDate(request.requestedAt)}</td>
              <td><StatusBadge status={request.status} /></td>
              <td>
                <Link
                  to={`/admin/solicitudes/${request.id}/carpeta`}
                  className="inline-flex items-center rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#2E3E48] transition hover:border-[#D94E1F] hover:text-[#D94E1F]"
                >
                  Abrir carpeta
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {requests.length === 0 && (
        <p className="empty-state">
          {hasAny
            ? 'Ninguna solicitud coincide con este estado. Elige otro indicador para ver más.'
            : 'Aún no hay solicitudes. Aparecerán aquí cuando se envíe el formulario de evaluación.'}
        </p>
      )}
    </div>
  )
}
