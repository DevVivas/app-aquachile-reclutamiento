import RequestsTable from './RequestsTable.jsx'

export default function RequestsSection({ title, note, requests, total, candidateById, showOwner }) {
  return (
    <section className="requests-section" aria-labelledby="requests-title">
      <div className="section-heading">
        <div className="section-title-line">
          <h2 id="requests-title">{title}</h2>
          <span className="result-count">{requests.length}</span>
        </div>
        <p className="requests-note">{note}</p>
      </div>

      <RequestsTable
        requests={requests}
        candidateById={candidateById}
        hasAny={total > 0}
        showOwner={showOwner}
      />

      <footer className="table-footer">
        Mostrando {requests.length} de {total} solicitudes
      </footer>
    </section>
  )
}
