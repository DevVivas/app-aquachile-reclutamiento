import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ROUTES } from '@/constants/routes.js'
import {
  getCarpetaBySolicitud,
  getCvSignedUrl,
  getDocumentoSignedUrl,
  uploadDocumentoCarpeta,
} from '@/services/carpetaService.js'
import { formatDate } from '@/utils/formatDate.js'

const MAX_EXPEDIENTE_BYTES = 15 * 1024 * 1024
const REPORT_EXTENSIONS = ['.pdf', '.doc', '.docx']
const NOTES_EXTENSIONS = ['.pdf', '.doc', '.docx', '.txt']

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function getFileExtension(filename = '') {
  const dotIndex = filename.lastIndexOf('.')
  return dotIndex === -1 ? '' : filename.slice(dotIndex).toLowerCase()
}

function documentTypeLabel(tipo) {
  if (tipo === 'cv') return 'Curriculum Vitae'
  if (tipo === 'informe_psicolaboral') return 'Informe psicolaboral'
  if (tipo === 'notas_entrevista') return 'Notas / Transcripción de entrevista'
  return tipo
}

export default function CarpetaPostulacionPage() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [downloadingId, setDownloadingId] = useState('')

  // Estado formulario de subida de informe psicolaboral
  const [reportFile, setReportFile] = useState(null)
  const [reportError, setReportError] = useState('')
  const [uploadingReport, setUploadingReport] = useState(false)
  const reportInputRef = useRef(null)

  // Estado formulario de subida de notas / transcripción de entrevista
  const [notesFile, setNotesFile] = useState(null)
  const [notesAuthorized, setNotesAuthorized] = useState(false)
  const [notesError, setNotesError] = useState('')
  const [uploadingNotes, setUploadingNotes] = useState(false)
  const notesInputRef = useRef(null)

  const loadFolder = useCallback(
    async (signal) => {
      setLoading(true)
      setError('')
      try {
        const result = await getCarpetaBySolicitud(id, { signal })
        setData(result)
      } catch (err) {
        if (err.name === 'AbortError') return
        setError(err.message || 'No fue posible abrir la carpeta privada.')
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

  const handleDownloadCv = async () => {
    setDownloadingId('cv')
    setFeedback(null)
    try {
      const { signedUrl } = await getCvSignedUrl(id)
      window.open(signedUrl, '_blank', 'noopener,noreferrer')
      setFeedback({
        type: 'success',
        text: 'Enlace temporal de descarga del CV generado (válido por 60 segundos).',
      })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No se pudo descargar el CV.' })
    } finally {
      setDownloadingId('')
    }
  }

  const handleDownloadDoc = async (doc) => {
    setDownloadingId(doc.id)
    setFeedback(null)
    try {
      const { signedUrl } = await getDocumentoSignedUrl(id, doc.id)
      window.open(signedUrl, '_blank', 'noopener,noreferrer')
      setFeedback({
        type: 'success',
        text: `Enlace temporal generado para "${doc.nombreArchivo}" (válido por 60 segundos).`,
      })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No se pudo descargar el documento.' })
    } finally {
      setDownloadingId('')
    }
  }

  const validateSelectedFile = (file, allowedExtensions, formatMessage) => {
    if (!file) return 'Selecciona un archivo antes de subir.'
    const ext = getFileExtension(file.name)
    if (!allowedExtensions.includes(ext)) {
      return `Formato no permitido. Solo se aceptan archivos ${formatMessage}.`
    }
    if (file.size <= 0) {
      return 'El archivo seleccionado está vacío.'
    }
    if (file.size > MAX_EXPEDIENTE_BYTES) {
      return 'El archivo no puede superar los 15 MB.'
    }
    return ''
  }

  const handleReportFileChange = (e) => {
    const file = e.target.files?.[0] || null
    if (!file) {
      setReportFile(null)
      setReportError('')
      return
    }
    const validation = validateSelectedFile(file, REPORT_EXTENSIONS, 'PDF, DOC o DOCX')
    if (validation) {
      setReportFile(null)
      setReportError(validation)
      if (reportInputRef.current) reportInputRef.current.value = ''
      return
    }
    setReportError('')
    setReportFile(file)
  }

  const handleUploadReport = async (e) => {
    e.preventDefault()
    const validation = validateSelectedFile(reportFile, REPORT_EXTENSIONS, 'PDF, DOC o DOCX')
    if (validation) {
      setReportError(validation)
      return
    }

    setUploadingReport(true)
    setReportError('')
    setFeedback(null)

    try {
      const created = await uploadDocumentoCarpeta(id, {
        tipo: 'informe_psicolaboral',
        archivo: reportFile,
      })
      setData((prev) =>
        prev ? { ...prev, documentos: [created, ...(prev.documentos ?? [])] } : prev,
      )
      setReportFile(null)
      if (reportInputRef.current) reportInputRef.current.value = ''
      setFeedback({
        type: 'success',
        text: 'Informe psicolaboral guardado en la carpeta privada.',
      })
    } catch (err) {
      setReportError(err.message || 'No fue posible subir el informe psicolaboral.')
    } finally {
      setUploadingReport(false)
    }
  }

  const handleNotesFileChange = (e) => {
    const file = e.target.files?.[0] || null
    if (!file) {
      setNotesFile(null)
      setNotesError('')
      return
    }
    const validation = validateSelectedFile(file, NOTES_EXTENSIONS, 'PDF, DOC, DOCX o TXT')
    if (validation) {
      setNotesFile(null)
      setNotesError(validation)
      if (notesInputRef.current) notesInputRef.current.value = ''
      return
    }
    setNotesError('')
    setNotesFile(file)
  }

  const handleUploadNotes = async (e) => {
    e.preventDefault()
    const validation = validateSelectedFile(notesFile, NOTES_EXTENSIONS, 'PDF, DOC, DOCX o TXT')
    if (validation) {
      setNotesError(validation)
      return
    }
    if (!notesAuthorized) {
      setNotesError(
        'Debes confirmar la autorización del postulante para adjuntar notas o transcripción de entrevista.',
      )
      return
    }

    setUploadingNotes(true)
    setNotesError('')
    setFeedback(null)

    try {
      const created = await uploadDocumentoCarpeta(id, {
        tipo: 'notas_entrevista',
        archivo: notesFile,
        autorizacionTranscripcion: true,
      })
      setData((prev) =>
        prev ? { ...prev, documentos: [created, ...(prev.documentos ?? [])] } : prev,
      )
      setNotesFile(null)
      setNotesAuthorized(false)
      if (notesInputRef.current) notesInputRef.current.value = ''
      setFeedback({
        type: 'success',
        text: 'Notas / transcripción de entrevista guardadas con autorización registrada.',
      })
    } catch (err) {
      setNotesError(err.message || 'No fue posible subir las notas de entrevista.')
    } finally {
      setUploadingNotes(false)
    }
  }

  return (
    <div className="dashboard-content">
      <div className="mb-4">
        <Link
          to={ROUTES.ADMIN}
          className="text-sm font-semibold text-[#2E3E48] underline-offset-4 hover:text-[#D94E1F] hover:underline"
        >
          ← Volver al panel principal
        </Link>
      </div>

      <header className="page-heading">
        <div className="page-heading-card">
          <p className="eyebrow">EXPEDIENTE PRIVADO DEL POSTULANTE</p>
          <h1>
            {data?.carpeta?.nombreCarpeta || data?.candidato?.nombre || 'Carpeta privada de CV'}
          </h1>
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

      {loading && (
        <div className="dashboard-notice">
          <p>Cargando carpeta privada del postulante…</p>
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
          <section
            aria-label="Identificación de carpeta privada"
            className="mb-6 rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="inline-block rounded bg-[#FDF1EC] px-2.5 py-1 font-mono text-xs font-semibold text-[#C03F14]">
                  Código único: {data.carpeta?.codigoUnico || 'Sin código'}
                </span>
                <h2 className="mt-2 text-lg font-semibold text-[#0F172A]">
                  {data.candidato?.nombre}
                </h2>
                <p className="text-sm text-[#475569]">
                  Postulación a <strong>{data.cargo}</strong> · {data.familiaCargo}
                </p>
                {data.oferta && (
                  <p className="mt-1 text-xs text-[#64748B]">
                    Oferta asociada: {data.oferta.cargo} ({data.oferta.ubicacion} ·{' '}
                    {data.oferta.modalidad})
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={downloadingId === 'cv'}
                onClick={handleDownloadCv}
                className="ui-button-primary px-4 py-2.5 text-xs"
              >
                {downloadingId === 'cv' ? 'Generando enlace…' : 'Descargar CV (enlace temporal)'}
              </button>
            </div>
          </section>

          <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section
              aria-label="Subir informe psicolaboral"
              className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs"
            >
              <h2 className="text-base font-semibold text-[#0F172A]">
                Subir informe psicolaboral
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Formatos permitidos: PDF, DOC o DOCX (máximo 15 MB).
              </p>

              <form onSubmit={handleUploadReport} noValidate className="mt-4 space-y-4">
                <div>
                  <label htmlFor="report-file" className="field-label">
                    Archivo de informe psicolaboral
                  </label>
                  <input
                    id="report-file"
                    ref={reportInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={handleReportFileChange}
                    className="form-input"
                  />
                  {reportError && <p className="field-error">{reportError}</p>}
                </div>

                <button
                  type="submit"
                  disabled={uploadingReport}
                  className="ui-button-primary px-4 py-2 text-xs"
                >
                  {uploadingReport ? 'Subiendo informe…' : 'Subir informe psicolaboral'}
                </button>
              </form>
            </section>

            <section
              aria-label="Subir notas o transcripción de entrevista"
              className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs"
            >
              <h2 className="text-base font-semibold text-[#0F172A]">
                Subir notas o transcripción de entrevista
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Formatos permitidos: PDF, DOC, DOCX o TXT (máximo 15 MB).
              </p>

              <form onSubmit={handleUploadNotes} noValidate className="mt-4 space-y-4">
                <div>
                  <label htmlFor="notes-file" className="field-label">
                    Archivo de notas o transcripción
                  </label>
                  <input
                    id="notes-file"
                    ref={notesInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.txt"
                    onChange={handleNotesFileChange}
                    className="form-input"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#1A252C]">
                  <input
                    type="checkbox"
                    checked={notesAuthorized}
                    onChange={(e) => setNotesAuthorized(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#D1D5DB]"
                  />
                  <span>
                    Confirmo que el postulante otorgó autorización expresa para registrar y utilizar
                    las notas o transcripción de esta entrevista en el proceso de selección.
                  </span>
                </label>

                {notesError && <p className="field-error">{notesError}</p>}

                <button
                  type="submit"
                  disabled={uploadingNotes}
                  className="ui-button-primary px-4 py-2 text-xs"
                >
                  {uploadingNotes ? 'Subiendo notas…' : 'Subir notas de entrevista'}
                </button>
              </form>
            </section>
          </div>

          <section className="requests-section" aria-label="Documentos en la carpeta privada">
            <div className="section-heading">
              <div className="section-title-line">
                <h2>Documentos almacenados en la carpeta</h2>
                <span className="result-count">{data.documentos?.length ?? 0}</span>
              </div>
              <p className="requests-note">
                Acceso restringido a personal autorizado · Enlaces firmados de 60 segundos
              </p>
            </div>

            {!data.documentos?.length ? (
              <p className="empty-state">No hay documentos cargados en esta carpeta.</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Tipo de documento</th>
                      <th>Archivo</th>
                      <th>Tamaño</th>
                      <th>Autorización</th>
                      <th>Fecha carga</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.documentos.map((doc) => (
                      <tr key={doc.id}>
                        <td>
                          <strong className="font-semibold text-[#0F172A]">
                            {documentTypeLabel(doc.tipo)}
                          </strong>
                        </td>
                        <td>{doc.nombreArchivo}</td>
                        <td>{formatBytes(doc.sizeBytes)}</td>
                        <td>
                          {doc.tipo === 'notas_entrevista'
                            ? doc.autorizacionTranscripcion
                              ? 'Autorizada'
                              : 'Pendiente'
                            : 'No aplica'}
                        </td>
                        <td>{formatDate(doc.createdAt?.slice(0, 10))}</td>
                        <td>
                          <button
                            type="button"
                            disabled={downloadingId === doc.id}
                            onClick={() => handleDownloadDoc(doc)}
                            className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#2E3E48] hover:border-[#D94E1F] hover:text-[#D94E1F]"
                          >
                            {downloadingId === doc.id ? 'Generando…' : 'Descargar'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
