import { Link } from 'react-router-dom'
import StatusBadge from './StatusBadge.jsx'
import { formatDate } from '@/utils/formatDate.js'

<<<<<<< HEAD
export default function RequestsTable({ requests, candidatesById }) {
=======
export default function RequestsTable({ requests, candidateById, hasAny, showOwner = true }) {
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
<<<<<<< HEAD
            <th>Código carpeta</th>
            <th>Candidato</th>
            <th>Cargo</th>
            <th>Familia</th>
            <th>Responsable</th>
            <th>Fecha</th>
            <th>Estado</th>
            <th>Carpeta privada</th>
=======
            <th scope="col">Candidato</th>
            <th scope="col">Cargo</th>
            <th scope="col">Familia de cargo</th>
            {showOwner && <th scope="col">Responsable</th>}
            <th scope="col">Fecha de solicitud</th>
            <th scope="col">Estado</th>
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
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
              <td>{candidatesById[request.candidateId] ?? 'Sin nombre'}</td>
              <td>{request.jobTitle}</td>
              <td>{request.jobFamily}</td>
<<<<<<< HEAD
              <td>{request.owner ?? 'Sin asignar'}</td>
=======
              {showOwner && <td>{request.owner || 'Sin asignar'}</td>}
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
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
    </div>
  )
}
