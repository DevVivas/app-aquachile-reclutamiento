import { useCallback, useEffect, useState } from 'react'
import {
  createCatalogCargo,
  createRubro,
  getAdminCatalogCargos,
  getAdminRubros,
  getCatalogCargoDocSignedUrl,
  updateCatalogCargo,
  updateRubro,
  uploadCatalogCargoDoc,
} from '@/services/catalogoService.js'

const ALLOWED_DOC_EXTENSIONS = ['.pdf', '.doc', '.docx']
const MAX_DOC_BYTES = 15 * 1024 * 1024

function getExtension(name = '') {
  const idx = name.lastIndexOf('.')
  return idx === -1 ? '' : name.slice(idx).toLowerCase()
}

export default function CatalogoCargosRubrosPage() {
  const [rubros, setRubros] = useState([])
  const [cargos, setCargos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState(null)

  // Formulario Rubro / Familia de cargo
  const [editingRubroName, setEditingRubroName] = useState('')
  const [rubroForm, setRubroForm] = useState({ nombre: '', descripcion: '', activa: true })
  const [rubroError, setRubroError] = useState('')
  const [savingRubro, setSavingRubro] = useState(false)

  // Formulario Cargo del catálogo
  const [editingCargoId, setEditingCargoId] = useState('')
  const [cargoForm, setCargoForm] = useState({
    nombre: '',
    familiaCargo: '',
    descripcionResumen: '',
    activo: true,
  })
  const [cargoError, setCargoError] = useState('')
  const [savingCargo, setSavingCargo] = useState(false)

  // Subida y descarga de documentos por cargo
  const [uploadingKey, setUploadingKey] = useState('')
  const [downloadingKey, setDownloadingKey] = useState('')

  const loadAll = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const [rubrosData, cargosData] = await Promise.all([
        getAdminRubros({ signal }),
        getAdminCatalogCargos({ signal }),
      ])
      setRubros(rubrosData)
      setCargos(cargosData)
      setCargoForm((prev) => ({
        ...prev,
        familiaCargo: prev.familiaCargo || rubrosData[0]?.nombre || '',
      }))
    } catch (err) {
      if (err.name === 'AbortError') return
      setError(err.message || 'No fue posible cargar el catálogo de cargos y rubros.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadAll(controller.signal)
    return () => controller.abort()
  }, [loadAll])

  const resetRubroForm = () => {
    setEditingRubroName('')
    setRubroForm({ nombre: '', descripcion: '', activa: true })
    setRubroError('')
  }

  const handleEditRubro = (rubro) => {
    setEditingRubroName(rubro.nombre)
    setRubroForm({
      nombre: rubro.nombre,
      descripcion: rubro.descripcion || '',
      activa: Boolean(rubro.activa),
    })
    setRubroError('')
  }

  const handleSubmitRubro = async (e) => {
    e.preventDefault()
    if (!rubroForm.nombre.trim() || rubroForm.nombre.trim().length < 2) {
      setRubroError('El nombre del rubro es obligatorio (mínimo 2 caracteres).')
      return
    }

    setSavingRubro(true)
    setRubroError('')
    setFeedback(null)

    try {
      if (editingRubroName) {
        const updated = await updateRubro(editingRubroName, rubroForm)
        setRubros((prev) =>
          prev.map((item) => (item.nombre === editingRubroName ? updated : item)),
        )
        if (editingRubroName !== updated.nombre) {
          setCargos((prev) =>
            prev.map((c) =>
              c.familiaCargo === editingRubroName ? { ...c, familiaCargo: updated.nombre } : c,
            ),
          )
        }
        setFeedback({ type: 'success', text: `Rubro "${updated.nombre}" actualizado.` })
      } else {
        const created = await createRubro(rubroForm)
        setRubros((prev) => [...prev, created].sort((a, b) => a.nombre.localeCompare(b.nombre)))
        setCargoForm((prev) => ({
          ...prev,
          familiaCargo: prev.familiaCargo || created.nombre,
        }))
        setFeedback({ type: 'success', text: `Rubro "${created.nombre}" creado.` })
      }
      resetRubroForm()
    } catch (err) {
      setRubroError(err.message || 'No fue posible guardar el rubro.')
    } finally {
      setSavingRubro(false)
    }
  }

  const handleToggleRubroActive = async (rubro) => {
    setFeedback(null)
    try {
      const updated = await updateRubro(rubro.nombre, {
        nombre: rubro.nombre,
        descripcion: rubro.descripcion,
        activa: !rubro.activa,
      })
      setRubros((prev) => prev.map((r) => (r.nombre === rubro.nombre ? updated : r)))
      setFeedback({
        type: 'success',
        text: `Rubro "${updated.nombre}" marcado como ${updated.activa ? 'Activo' : 'Inactivo'} (los registros históricos se mantienen intactos).`,
      })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No se pudo actualizar el estado del rubro.' })
    }
  }

  const resetCargoForm = () => {
    setEditingCargoId('')
    setCargoForm({
      nombre: '',
      familiaCargo: rubros[0]?.nombre || '',
      descripcionResumen: '',
      activo: true,
    })
    setCargoError('')
  }

  const handleEditCargo = (cargo) => {
    setEditingCargoId(cargo.id)
    setCargoForm({
      nombre: cargo.nombre,
      familiaCargo: cargo.familiaCargo,
      descripcionResumen: cargo.descripcionResumen || '',
      activo: Boolean(cargo.activo),
    })
    setCargoError('')
  }

  const handleSubmitCargo = async (e) => {
    e.preventDefault()
    if (!cargoForm.nombre.trim() || cargoForm.nombre.trim().length < 2) {
      setCargoError('El nombre del cargo es obligatorio (mínimo 2 caracteres).')
      return
    }
    if (!cargoForm.familiaCargo) {
      setCargoError('Selecciona el rubro o familia de cargo asociada.')
      return
    }

    setSavingCargo(true)
    setCargoError('')
    setFeedback(null)

    try {
      if (editingCargoId) {
        const updated = await updateCatalogCargo(editingCargoId, cargoForm)
        setCargos((prev) => prev.map((c) => (c.id === editingCargoId ? updated : c)))
        setFeedback({ type: 'success', text: `Cargo "${updated.nombre}" actualizado.` })
      } else {
        const created = await createCatalogCargo(cargoForm)
        setCargos((prev) => [created, ...prev])
        setFeedback({ type: 'success', text: `Cargo "${created.nombre}" agregado al catálogo.` })
      }
      resetCargoForm()
    } catch (err) {
      setCargoError(err.message || 'No fue posible guardar el cargo.')
    } finally {
      setSavingCargo(false)
    }
  }

  const handleToggleCargoActive = async (cargo) => {
    setFeedback(null)
    try {
      const updated = await updateCatalogCargo(cargo.id, {
        nombre: cargo.nombre,
        familiaCargo: cargo.familiaCargo,
        descripcionResumen: cargo.descripcionResumen,
        activo: !cargo.activo,
      })
      setCargos((prev) => prev.map((c) => (c.id === cargo.id ? updated : c)))
      setFeedback({
        type: 'success',
        text: `Cargo "${updated.nombre}" marcado como ${updated.activo ? 'Activo' : 'Inactivo'} (sin afectar postulaciones históricas).`,
      })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No se pudo cambiar el estado del cargo.' })
    }
  }

  const handleUploadCargoDoc = async (cargoId, tipoDocumento, event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const ext = getExtension(file.name)
    if (!ALLOWED_DOC_EXTENSIONS.includes(ext)) {
      setFeedback({
        type: 'error',
        text: 'Formato no permitido. Solo se aceptan archivos PDF, DOC o DOCX.',
      })
      return
    }
    if (file.size <= 0 || file.size > MAX_DOC_BYTES) {
      setFeedback({
        type: 'error',
        text: 'El archivo debe pesar más de 0 bytes y como máximo 15 MB.',
      })
      return
    }

    const opKey = `${cargoId}-${tipoDocumento}`
    setUploadingKey(opKey)
    setFeedback(null)

    try {
      const updatedCargo = await uploadCatalogCargoDoc(cargoId, {
        tipoDocumento,
        archivo: file,
      })
      setCargos((prev) => prev.map((c) => (c.id === cargoId ? updatedCargo : c)))
      setFeedback({
        type: 'success',
        text:
          tipoDocumento === 'descripcion_cargo'
            ? `Descripción de cargo adjuntada a "${updatedCargo.nombre}".`
            : `Pauta de entrevista adjuntada a "${updatedCargo.nombre}".`,
      })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No se pudo subir el documento.' })
    } finally {
      setUploadingKey('')
    }
  }

  const handleDownloadCargoDoc = async (cargo, tipoDocumento) => {
    const opKey = `${cargo.id}-${tipoDocumento}`
    setDownloadingKey(opKey)
    setFeedback(null)
    try {
      const { signedUrl } = await getCatalogCargoDocSignedUrl(cargo.id, tipoDocumento)
      window.open(signedUrl, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No se pudo descargar el documento.' })
    } finally {
      setDownloadingKey('')
    }
  }

  return (
    <div className="dashboard-content">
      <header className="page-heading">
        <div className="page-heading-card">
          <p className="eyebrow">CATÁLOGO ESTRUCTURAL DE RECLUTAMIENTO</p>
          <h1>Cargos, rubros y pautas de entrevista</h1>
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
          <p>Cargando catálogo de cargos y rubros…</p>
        </div>
      )}

      {!loading && error && (
        <div role="alert" className="dashboard-notice dashboard-error">
          <h2>Error al cargar catálogo</h2>
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && (
        <div className="space-y-8">
          {/* SECCIÓN 1: RUBROS / FAMILIAS DE CARGO */}
          <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-[#0F172A]">
                  Rubros y familias de cargo ({rubros.length})
                </h2>
                <p className="text-xs text-[#64748B]">
                  Al desactivar un rubro se oculta para nuevas postulaciones pero se conservan los procesos históricos.
                </p>
              </div>
              {editingRubroName && (
                <button
                  type="button"
                  onClick={resetRubroForm}
                  className="rounded border border-[#CBD5E1] px-3 py-1 text-xs font-semibold text-[#2E3E48]"
                >
                  Cancelar edición
                </button>
              )}
            </div>

            <form
              onSubmit={handleSubmitRubro}
              noValidate
              className="mb-6 grid grid-cols-1 gap-3 rounded-lg bg-[#F8FAFC] p-4 sm:grid-cols-12"
            >
              <div className="sm:col-span-4">
                <label htmlFor="rubro-nombre" className="field-label">
                  Nombre del rubro *
                </label>
                <input
                  id="rubro-nombre"
                  type="text"
                  value={rubroForm.nombre}
                  onChange={(e) => setRubroForm((prev) => ({ ...prev, nombre: e.target.value }))}
                  placeholder="Ej. Innovación y Biotecnología"
                  className="form-input"
                />
              </div>
              <div className="sm:col-span-5">
                <label htmlFor="rubro-descripcion" className="field-label">
                  Descripción breve
                </label>
                <input
                  id="rubro-descripcion"
                  type="text"
                  value={rubroForm.descripcion}
                  onChange={(e) =>
                    setRubroForm((prev) => ({ ...prev, descripcion: e.target.value }))
                  }
                  placeholder="Alcance operativo del rubro"
                  className="form-input"
                />
              </div>
              <div className="flex items-end sm:col-span-3">
                <button
                  type="submit"
                  disabled={savingRubro}
                  className="ui-button-primary w-full px-4 py-2.5 text-xs"
                >
                  {savingRubro
                    ? 'Guardando…'
                    : editingRubroName
                      ? 'Actualizar rubro'
                      : 'Agregar rubro'}
                </button>
              </div>
              {rubroError && <p className="field-error sm:col-span-12">{rubroError}</p>}
            </form>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Rubro / Familia</th>
                    <th>Descripción</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {rubros.map((rubro) => (
                    <tr key={rubro.nombre}>
                      <td>
                        <strong className="font-semibold text-[#0F172A]">{rubro.nombre}</strong>
                      </td>
                      <td>{rubro.descripcion || '—'}</td>
                      <td>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            rubro.activa
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {rubro.activa ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEditRubro(rubro)}
                            className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#2E3E48] hover:border-[#D94E1F] hover:text-[#D94E1F]"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleRubroActive(rubro)}
                            className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#2E3E48]"
                          >
                            {rubro.activa ? 'Desactivar' : 'Activar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* SECCIÓN 2: CARGOS Y DOCUMENTACIÓN ASOCIADA */}
          <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-[#0F172A]">
                  Catálogo de cargos y documentos guía ({cargos.length})
                </h2>
                <p className="text-xs text-[#64748B]">
                  Adjunta la descripción oficial del cargo y la pauta de entrevista por cada perfil.
                </p>
              </div>
              {editingCargoId && (
                <button
                  type="button"
                  onClick={resetCargoForm}
                  className="rounded border border-[#CBD5E1] px-3 py-1 text-xs font-semibold text-[#2E3E48]"
                >
                  Cancelar edición
                </button>
              )}
            </div>

            <form
              onSubmit={handleSubmitCargo}
              noValidate
              className="mb-6 grid grid-cols-1 gap-3 rounded-lg bg-[#F8FAFC] p-4 sm:grid-cols-12"
            >
              <div className="sm:col-span-4">
                <label htmlFor="cargo-nombre" className="field-label">
                  Nombre del cargo *
                </label>
                <input
                  id="cargo-nombre"
                  type="text"
                  value={cargoForm.nombre}
                  onChange={(e) => setCargoForm((prev) => ({ ...prev, nombre: e.target.value }))}
                  placeholder="Ej. Jefe de Centro de Cultivo"
                  className="form-input"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="cargo-familia" className="field-label">
                  Rubro / Familia *
                </label>
                <select
                  id="cargo-familia"
                  value={cargoForm.familiaCargo}
                  onChange={(e) =>
                    setCargoForm((prev) => ({ ...prev, familiaCargo: e.target.value }))
                  }
                  className="form-input"
                >
                  <option value="" disabled>
                    Selecciona rubro
                  </option>
                  {rubros.map((rubro) => (
                    <option key={rubro.nombre} value={rubro.nombre}>
                      {rubro.nombre} {!rubro.activa ? '(Inactivo)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="cargo-resumen" className="field-label">
                  Resumen del perfil
                </label>
                <input
                  id="cargo-resumen"
                  type="text"
                  value={cargoForm.descripcionResumen}
                  onChange={(e) =>
                    setCargoForm((prev) => ({ ...prev, descripcionResumen: e.target.value }))
                  }
                  placeholder="Objetivo principal del cargo"
                  className="form-input"
                />
              </div>
              <div className="flex items-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={savingCargo}
                  className="ui-button-primary w-full px-4 py-2.5 text-xs"
                >
                  {savingCargo
                    ? 'Guardando…'
                    : editingCargoId
                      ? 'Actualizar'
                      : 'Agregar cargo'}
                </button>
              </div>
              {cargoError && <p className="field-error sm:col-span-12">{cargoError}</p>}
            </form>

            {!cargos.length ? (
              <p className="empty-state">Aún no hay cargos registrados en el catálogo.</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Cargo</th>
                      <th>Rubro / Familia</th>
                      <th>Descripción de cargo</th>
                      <th>Pauta de entrevista</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cargos.map((cargo) => {
                      const descInputId = `desc-doc-${cargo.id}`
                      const pautaInputId = `pauta-doc-${cargo.id}`
                      return (
                        <tr key={cargo.id}>
                          <td>
                            <strong className="block font-semibold text-[#0F172A]">
                              {cargo.nombre}
                            </strong>
                            {cargo.descripcionResumen && (
                              <span className="text-xs text-[#64748B]">
                                {cargo.descripcionResumen}
                              </span>
                            )}
                          </td>
                          <td>{cargo.familiaCargo}</td>
                          <td>
                            <div className="flex flex-col gap-1">
                              {cargo.descripcionDoc ? (
                                <button
                                  type="button"
                                  disabled={downloadingKey === `${cargo.id}-descripcion_cargo`}
                                  onClick={() =>
                                    handleDownloadCargoDoc(cargo, 'descripcion_cargo')
                                  }
                                  className="text-left text-xs font-semibold text-[#D94E1F] underline"
                                >
                                  {cargo.descripcionDoc.nombreArchivo}
                                </button>
                              ) : (
                                <span className="text-xs text-[#64748B]">Sin archivo</span>
                              )}
                              <label
                                htmlFor={descInputId}
                                className="inline-flex w-fit cursor-pointer items-center rounded border border-[#CBD5E1] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#2E3E48] hover:border-[#D94E1F] hover:text-[#D94E1F]"
                              >
                                {uploadingKey === `${cargo.id}-descripcion_cargo`
                                  ? 'Subiendo…'
                                  : cargo.descripcionDoc
                                    ? 'Reemplazar'
                                    : 'Adjuntar PDF/DOC'}
                              </label>
                              <input
                                id={descInputId}
                                type="file"
                                accept=".pdf,.doc,.docx"
                                aria-label={`Adjuntar descripción de cargo para ${cargo.nombre}`}
                                className="sr-only"
                                onChange={(e) =>
                                  handleUploadCargoDoc(cargo.id, 'descripcion_cargo', e)
                                }
                              />
                            </div>
                          </td>
                          <td>
                            <div className="flex flex-col gap-1">
                              {cargo.pautaDoc ? (
                                <button
                                  type="button"
                                  disabled={downloadingKey === `${cargo.id}-pauta_entrevista`}
                                  onClick={() =>
                                    handleDownloadCargoDoc(cargo, 'pauta_entrevista')
                                  }
                                  className="text-left text-xs font-semibold text-[#D94E1F] underline"
                                >
                                  {cargo.pautaDoc.nombreArchivo}
                                </button>
                              ) : (
                                <span className="text-xs text-[#64748B]">Sin archivo</span>
                              )}
                              <label
                                htmlFor={pautaInputId}
                                className="inline-flex w-fit cursor-pointer items-center rounded border border-[#CBD5E1] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#2E3E48] hover:border-[#D94E1F] hover:text-[#D94E1F]"
                              >
                                {uploadingKey === `${cargo.id}-pauta_entrevista`
                                  ? 'Subiendo…'
                                  : cargo.pautaDoc
                                    ? 'Reemplazar'
                                    : 'Adjuntar PDF/DOC'}
                              </label>
                              <input
                                id={pautaInputId}
                                type="file"
                                accept=".pdf,.doc,.docx"
                                aria-label={`Adjuntar pauta de entrevista para ${cargo.nombre}`}
                                className="sr-only"
                                onChange={(e) =>
                                  handleUploadCargoDoc(cargo.id, 'pauta_entrevista', e)
                                }
                              />
                            </div>
                          </td>
                          <td>
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                cargo.activo
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {cargo.activo ? 'Activo' : 'Inactivo'}
                            </span>
                          </td>
                          <td>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleEditCargo(cargo)}
                                className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#2E3E48] hover:border-[#D94E1F] hover:text-[#D94E1F]"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleCargoActive(cargo)}
                                className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#2E3E48]"
                              >
                                {cargo.activo ? 'Desactivar' : 'Activar'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
