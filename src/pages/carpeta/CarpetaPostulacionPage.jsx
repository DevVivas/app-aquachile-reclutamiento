import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ROUTES } from '@/constants/routes.js'
import {
  getDocumentoCarpetaSignedUrl,
  getSolicitudCarpeta,
  updateSolicitudEstado,
  uploadDocumentoCarpeta,
} from '@/services/carpetaService.js'

const DOC_TYPE_LABELS = {
  cv: 'Curriculum Vitae',
  informe_psicolaboral: 'Informe psicolaboral',
  notas_entrevista: 'Notas / Transcripción de entrevista',
}

const SOLICITUD_ESTADOS = ['Pendiente', 'En evaluación', 'Completada', 'Descartada']

const ALLOWED_REPORT_EXTENSIONS = ['.pdf', '.doc', '.docx']
const ALLOWED_NOTES_EXTENSIONS = ['.pdf', '.doc', '.docx', '.txt']
const MAX_EXPEDIENTE_BYTES = 15 * 1024 * 1024

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function getExtension(name = '') {
  const idx = name.lastIndexOf('.')
  return idx === -1 ? '' : name.slice(idx).toLowerCase()
}

export default function CarpetaPostulacionPage() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Estado de avance de postulación (v4)
  const [nextStatus, setNextStatus] = useState('Pendiente')
  const [statusComment, setStatusComment] = useState('')
  const [savingStatus, setSavingStatus] = useState(false)

  const [docType, setDocType] = useState('informe_psicolaboral')
  const [selectedFile, setSelectedFile] = useState(null)
  const [authorizedTranscription, setAuthorizedTranscription] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [downloadingDocId, setDownloadingDocId] = useState('')
  const [feedback, setFeedback] = useState(null)

  const loadFolder = useCallback(
    async (signal) => {
      setLoading(true)
      setError('')
      try {
        const result = await getSolicitudCarpeta(id, { signal })
        setData(result)
        setNextStatus(result.estado)
      } catch (err) {
        if (err.name === 'AbortError') return
        setError(err.message || 'No fue posible cargar la carpeta de postulación.')
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [id],
  )

  useEffect(() => {
    const controller = new AbortController()
    loadFolder(controller.signal)
    return () => controller.abort()
  }, [loadFolder])

  const handleStatusUpdate = async (e) => {
    e.preventDefault()
    setFeedback(null)

    if (nextStatus === 'Descartada' && statusComment.trim().length < 3) {
      setFeedback({
        type: 'error',
        text: 'Para marcar la postulación como Descartada debes indicar una observación breve.',
      })
      return
    }

    setSavingStatus(true)
    try {
      const result = await updateSolicitudEstado(id, {
        estado: nextStatus,
        comentario: statusComment,
      })
      setData((prev) => ({
        ...prev,
        estado: result.status,
        responsable: result.owner || prev.responsable,
        historialEstados: [result.registroHistorial, ...(prev.historialEstados || [])],
      }))
      setStatusComment('')
      setFeedback({
        type: 'success',
        text: `Estado de avance actualizado a "${result.status}".`,
      })
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'No fue posible actualizar el estado de la postulación.',
      })
    } finally {
      setSavingStatus(false)
    }
  }

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] ?? null
    setFeedback(null)

    if (!file) {
      setSelectedFile(null)
      return
    }

    const ext = getExtension(file.name)
    const allowedExts =
      docType === 'informe_psicolaboral' ? ALLOWED_REPORT_EXTENSIONS : ALLOWED_NOTES_EXTENSIONS

    if (!allowedExts.includes(ext)) {
      setSelectedFile(null)
      event.target.value = ''
      setFeedback({
        type: 'error',
        text:
          docType === 'informe_psicolaboral'
            ? 'El informe psicolaboral debe estar en formato PDF, DOC o DOCX.'
            : 'Las notas o transcripción deben estar en formato PDF, DOC, DOCX o TXT.',
      })
      return
    }

    if (file.size <= 0 || file.size > MAX_EXPEDIENTE_BYTES) {
      setSelectedFile(null)
      event.target.value = ''
      setFeedback({
        type: 'error',
        text: 'El archivo debe pesar más de 0 bytes y como máximo 15 MB.',
      })
      return
    }

    setSelectedFile(file)
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    setFeedback(null)

    if (!selectedFile) {
      setFeedback({ type: 'error', text: 'Selecciona un archivo antes de subirlo.' })
      return
    }
    if (docType === 'notas_entrevista' && !authorizedTranscription) {
      setFeedback({
        type: 'error',
        text: 'Debes confirmar que el postulante autorizó el registro o transcripción de la entrevista.',
      })
      return
    }

    setUploading(true)
    try {
      const created = await uploadDocumentoCarpeta(id, {
        tipo: docType,
        archivo: selectedFile,
        autorizacionTranscripcion: authorizedTranscription,
      })
      setData((prev) => ({
        ...prev,
        documentos: [created, ...(prev?.documentos ?? [])],
      }))
      setSelectedFile(null)
      setAuthorizedTranscription(false)
      const inputEl = document.getElementById('expediente-file')
      if (inputEl) inputEl.value = ''
      setFeedback({
        type: 'success',
        text: 'Documento guardado correctamente en la carpeta privada.',
      })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No fue posible subir el documento.' })
    } finally {
      setUploading(false)
    }
  }

  const handleDownload = async (doc) => {
    setDownloadingDocId(doc.id)
    setFeedback(null)
    try {
      const { signedUrl } = await getDocumentoCarpetaSignedUrl(id, doc.id)
      window.open(signedUrl, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No fue posible descargar el documento.' })
    } finally {
      setDownloadingDocId('')
    }
  }

  return (
    <div className="dashboard-content">
      <div className="mb-4">
        <Link
          to={ROUTES.ADMIN}
          className="text-sm font-medium text-[#2E3E48] underline-offset-4 hover:text-[#D94E1F] hover:underline"
        >
          ← Volver al dashboard de solicitudes
        </Link>
      </div>

      {loading && (
        <div className="dashboard-notice">
          <p>Abriendo carpeta privada de postulación…</p>
        </div>
      )}

      {!loading && error && (
        <div role="alert" className="dashboard-notice dashboard-error">
          <h2>No se pudo abrir la carpeta</h2>
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && data && (
        <>
          <header className="page-heading">
            <div className="page-heading-card">
              <p className="eyebrow">
                CARPETA PRIVADA · {data.carpeta?.codigoUnico || 'EXPEDIENTE'}
              </p>
              <h1>{data.carpeta?.nombreCarpeta || data.candidato?.nombre}</h1>
              <p className="mt-1 text-sm text-[#5A6570]">
                Cargo postulado: <strong>{data.cargo}</strong> ({data.familiaCargo}) · Estado
                actual: <strong>{data.estado}</strong>
                {data.responsable ? ` · Responsable: ${data.responsable}` : ''}
              </p>
              {data.carpeta?.codigoUnico && (
                <p className="mt-1 text-xs text-[#64748B]">
                  Enlace de seguimiento público del postulante:{' '}
                  <Link
                    to={`${ROUTES.TRACKING}?codigo=${encodeURIComponent(data.carpeta.codigoUnico)}`}
                    className="font-semibold text-[#D94E1F] underline"
                  >
                    /seguimiento?codigo={data.carpeta.codigoUnico}
                  </Link>
                </p>
              )}
            </div>
          </header>

          {feedback && (
            <div
              role="status"
              className={`mb-5 rounded-lg border px-4 py-3 text-sm ${
                feedback.type === 'error'
                  ? 'border-red-200 bg-red-50 text-[#DC2626]'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* PANEL DE ESTADO DE AVANCE E HISTORIAL AUDITABLE (v4) */}
          <section className="mb-6 rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
            <h2 className="text-lg font-semibold text-[#0F172A]">
              Estado de avance de la postulación
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Actualiza la etapa del candidato y deja trazabilidad auditable del proceso.
            </p>

            <form
              onSubmit={handleStatusUpdate}
              noValidate
              className="mt-4 grid grid-cols-1 gap-3 rounded-lg bg-[#F8FAFC] p-4 sm:grid-cols-12"
            >
              <div className="sm:col-span-3">
                <label htmlFor="solicitud-estado" className="field-label">
                  Etapa actual
                </label>
                <select
                  id="solicitud-estado"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="form-input"
                >
                  {SOLICITUD_ESTADOS.map((estadoOption) => (
                    <option key={estadoOption} value={estadoOption}>
                      {estadoOption}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-6">
                <label htmlFor="solicitud-comentario" className="field-label">
                  Observación / Hito de avance{' '}
                  {nextStatus === 'Descartada' ? '(obligatoria para descarte)' : '(opcional)'}
                </label>
                <input
                  id="solicitud-comentario"
                  type="text"
                  value={statusComment}
                  onChange={(e) => setStatusComment(e.target.value)}
                  placeholder="Ej. Entrevista psicolaboral realizada con informe favorable"
                  className="form-input"
                />
              </div>
              <div className="flex items-end sm:col-span-3">
                <button
                  type="submit"
                  disabled={savingStatus}
                  className="ui-button-primary w-full px-4 py-2.5 text-xs"
                >
                  {savingStatus ? 'Actualizando…' : 'Guardar avance'}
                </button>
              </div>
            </form>

            {Array.isArray(data.historialEstados) && data.historialEstados.length > 0 && (
              <div className="mt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Historial de cambios de estado ({data.historialEstados.length})
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {data.historialEstados.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <strong className="font-semibold text-[#0F172A]">
                          {item.estadoAnterior
                            ? `${item.estadoAnterior} → ${item.estadoNuevo}`
                            : item.estadoNuevo}
                        </strong>
                        {item.comentario && (
                          <span className="ml-2 text-[#2E3E48]">— {item.comentario}</span>
                        )}
                      </div>
                      <span className="text-[#64748B]">
                        {item.cambiadoPor} · {new Date(item.createdAt).toLocaleString('es-CL')}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Listado de documentos privados */}
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs lg:col-span-7">
              <h2 className="text-lg font-semibold text-[#0F172A]">
                Documentos en la carpeta ({data.documentos.length})
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Todos los archivos se almacenan de forma privada y se descargan mediante enlaces
                temporales de 60 segundos.
              </p>

              {data.documentos.length === 0 ? (
                <p className="empty-state mt-4">Aún no hay documentos en esta carpeta.</p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-200">
                  {data.documentos.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div>
                        <span className="inline-flex rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-[#2E3E48]">
                          {DOC_TYPE_LABELS[doc.tipo] || doc.tipo}
                        </span>
                        <p className="mt-1 text-sm font-semibold text-[#0F172A]">
                          {doc.nombreArchivo}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          Tamaño: {formatFileSize(doc.sizeBytes)} · Subido:{' '}
                          {doc.createdAt?.slice(0, 10)}
                          {doc.autorizacionTranscripcion ? ' · Con autorización registrada' : ''}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={downloadingDocId === doc.id}
                        onClick={() => handleDownload(doc)}
                        className="rounded border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#2E3E48] hover:border-[#D94E1F] hover:text-[#D94E1F] disabled:opacity-50"
                      >
                        {downloadingDocId === doc.id ? 'Generando enlace…' : 'Descargar'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Subida de informe psicolaboral o notas/transcripción */}
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs lg:col-span-5">
              <h2 className="text-lg font-semibold text-[#0F172A]">
                Agregar documento al expediente
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Adjunta el informe psicolaboral o las notas/transcripción de entrevista del
                candidato.
              </p>

              <form onSubmit={handleUpload} noValidate className="mt-4 flex flex-col gap-4">
                <div>
                  <label htmlFor="doc-tipo" className="field-label">
                    Tipo de documento
                  </label>
                  <select
                    id="doc-tipo"
                    value={docType}
                    onChange={(e) => {
                      setDocType(e.target.value)
                      setSelectedFile(null)
                      setAuthorizedTranscription(false)
                      setFeedback(null)
                    }}
                    className="form-input"
                  >
                    <option value="informe_psicolaboral">Informe psicolaboral (PDF/DOCX)</option>
                    <option value="notas_entrevista">
                      Notas o transcripción de entrevista (PDF/DOCX/TXT)
                    </option>
                  </select>
                </div>

                {docType === 'notas_entrevista' && (
                  <label className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                    <input
                      type="checkbox"
                      checked={authorizedTranscription}
                      onChange={(e) => setAuthorizedTranscription(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#D94E1F]"
                    />
                    <span>
                      Confirmo que el postulante otorgó autorización expresa para registrar y
                      almacenar las notas o transcripción de esta entrevista.
                    </span>
                  </label>
                )}

                <div>
                  <label htmlFor="expediente-file" className="field-label">
                    Archivo (máximo 15 MB)
                  </label>
                  <input
                    id="expediente-file"
                    type="file"
                    accept={docType === 'informe_psicolaboral' ? '.pdf,.doc,.docx' : '.pdf,.doc,.docx,.txt'}
                    onChange={handleFileChange}
                    className="form-input text-xs"
                  />
                  {selectedFile && (
                    <p className="mt-1 text-xs text-[#5A6570]">
                      Seleccionado: {selectedFile.name} ({formatFileSize(selectedFile.size)})
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={uploading}
                  className="ui-button-primary mt-1 w-full px-4 py-2.5 text-sm"
                >
                  {uploading ? 'Subiendo documento…' : 'Guardar en carpeta privada'}
                </button>
              </form>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
