/** Estado de carga o error de un panel. */
export default function DashboardState({ loading, error, onRetry }) {
  if (loading) {
    return (
      <div role="status" aria-label="Cargando información">
        <div className="metrics-grid" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton skeleton-card" />
          ))}
        </div>
        <div className="skeleton skeleton-table" aria-hidden="true" />
      </div>
    )
  }

  if (!error) return null

  return (
    <section className="dashboard-notice dashboard-error" role="alert">
      <h2>No se pudo cargar la información</h2>
      <p>{error}</p>
      <button type="button" className="dashboard-retry" onClick={onRetry}>
        Reintentar
      </button>
    </section>
  )
}
