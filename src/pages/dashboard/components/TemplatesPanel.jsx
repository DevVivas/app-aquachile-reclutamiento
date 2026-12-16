import { useState } from 'react'
import { getTemplates, getTemplateUrl } from '@/services/solicitudesService.js'
import { useApiData } from '../hooks/useApiData.js'

/** Plantillas de evaluación disponibles para descargar. */
export default function TemplatesPanel() {
  const { loading, error, data, retry } = useApiData(getTemplates)
  const [downloadingId, setDownloadingId] = useState(null)
  const [downloadError, setDownloadError] = useState(null)

  const download = async (id) => {
    setDownloadingId(id)
    setDownloadError(null)
    try {
      globalThis.location.assign(await getTemplateUrl(id))
    } catch (requestError) {
      setDownloadError(requestError.message)
    } finally {
      setDownloadingId(null)
    }
  }

  return (
    <section className="panel">
      <h2>Plantillas de evaluación</h2>
      {loading && <p className="panel-empty">Cargando plantillas…</p>}
      {error && (
        <p className="panel-error" role="alert">
          {error}{' '}
          <button type="button" className="text-button" onClick={retry}>
            Reintentar
          </button>
        </p>
      )}
      {downloadError && (
        <p className="panel-error" role="alert">
          {downloadError}
        </p>
      )}
      {data?.length === 0 && <p className="panel-empty">Aún no hay plantillas disponibles.</p>}
      {data?.length > 0 && (
        <ul className="template-list">
          {data.map(({ id, name, version }) => (
            <li key={id}>
              <span>
                {name} <small>v{version}</small>
              </span>
              <button
                type="button"
                className="text-button"
                disabled={downloadingId === id}
                aria-label={`Descargar ${name}`}
                onClick={() => download(id)}
              >
                {downloadingId === id ? 'Preparando…' : 'Descargar'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
