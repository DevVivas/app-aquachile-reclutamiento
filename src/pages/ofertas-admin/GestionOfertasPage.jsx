import { useCallback, useEffect, useState } from 'react'
import { JOB_FAMILIES } from '@/constants/jobFamilies.js'
import { isOfferClosed, OFFER_MODALITIES } from '@/constants/offers.js'
import { validateJobTitle } from '@/pages/formulario/constants.js'
import {
  changeOfferStatus,
  createOffer,
  getAdminOffers,
  updateOffer,
} from '@/services/ofertasService.js'
import { formatDate } from '@/utils/formatDate.js'

const TODAY_ISO = () => new Date().toISOString().slice(0, 10)
const NEXT_MONTH_ISO = () => {
  const date = new Date()
  date.setDate(date.getDate() + 30)
  return date.toISOString().slice(0, 10)
}

const EMPTY_FORM = {
  cargo: '',
  familiaCargo: '',
  ubicacion: '',
  modalidad: 'Presencial',
  fechaPublicacion: TODAY_ISO(),
  fechaCierre: NEXT_MONTH_ISO(),
  vacantes: 1,
  requisitos: '',
  funciones: '',
  beneficios: '',
  rangoSalarial: '',
  estado: 'Borrador',
}

function validateOfferForm(values) {
  const errors = {}
  const titleError = validateJobTitle(values.cargo)
  if (titleError) errors.cargo = titleError

  if (!values.familiaCargo) {
    errors.familiaCargo = 'Selecciona una familia de cargo.'
  }
  if (!values.ubicacion || values.ubicacion.trim().length < 2) {
    errors.ubicacion = 'Ingresa la ubicación (mínimo 2 caracteres).'
  }
  if (!values.modalidad) {
    errors.modalidad = 'Selecciona la modalidad.'
  }
  if (!values.fechaPublicacion) {
    errors.fechaPublicacion = 'Ingresa la fecha de publicación.'
  }
  if (!values.fechaCierre) {
    errors.fechaCierre = 'Ingresa la fecha de cierre.'
  } else if (values.fechaPublicacion && values.fechaCierre < values.fechaPublicacion) {
    errors.fechaCierre = 'La fecha de cierre no puede ser anterior a la publicación.'
  }

  const vacantes = Number(values.vacantes)
  if (!Number.isInteger(vacantes) || vacantes < 1 || vacantes > 99) {
    errors.vacantes = 'Indica entre 1 y 99 vacantes.'
  }
  if (!values.requisitos || values.requisitos.trim().length < 10) {
    errors.requisitos = 'Describe los requisitos (mínimo 10 caracteres).'
  }
  if (!values.funciones || values.funciones.trim().length < 10) {
    errors.funciones = 'Describe las funciones principales (mínimo 10 caracteres).'
  }
  if (!values.beneficios || values.beneficios.trim().length < 5) {
    errors.beneficios = 'Indica los beneficios (mínimo 5 caracteres).'
  }
  if (!values.rangoSalarial || values.rangoSalarial.trim().length < 3) {
    errors.rangoSalarial = 'Indica el rango salarial.'
  }

  return errors
}

function offerStatusBadgeClass(status) {
  if (status === 'Publicada') return 'status-badge status-finished'
  if (status === 'Borrador' || status === 'Despublicada') return 'status-badge status-progress'
  return 'status-badge status-pending'
}

export default function GestionOfertasPage() {
  const [offers, setOffers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState(null)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [formValues, setFormValues] = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const [closingOffer, setClosingOffer] = useState(null)
  const [closureType, setClosureType] = useState('Cerrada por cupos')
  const [closureReason, setClosureReason] = useState('')
  const [closureError, setClosureError] = useState('')
  const [statusUpdatingId, setStatusUpdatingId] = useState(null)

  const loadOffers = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const data = await getAdminOffers({ signal })
      setOffers(Array.isArray(data) ? data : [])
    } catch (err) {
      if (err.name === 'AbortError') return
      setError(err.message || 'No fue posible cargar las ofertas.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadOffers(controller.signal)
    return () => controller.abort()
  }, [loadOffers])

  const openCreateForm = () => {
    setEditingId(null)
    setFormValues({
      ...EMPTY_FORM,
      fechaPublicacion: TODAY_ISO(),
      fechaCierre: NEXT_MONTH_ISO(),
    })
    setFormErrors({})
    setFeedback(null)
    setEditorOpen(true)
  }

  const openEditForm = (offer) => {
    setEditingId(offer.id)
    setFormValues({
      cargo: offer.cargo,
      familiaCargo: offer.familiaCargo,
      ubicacion: offer.ubicacion,
      modalidad: offer.modalidad,
      fechaPublicacion: offer.fechaPublicacion,
      fechaCierre: offer.fechaCierre,
      vacantes: offer.vacantes,
      requisitos: offer.requisitos,
      funciones: offer.funciones,
      beneficios: offer.beneficios,
      rangoSalarial: offer.rangoSalarial,
      estado: offer.estado,
    })
    setFormErrors({})
    setFeedback(null)
    setEditorOpen(true)
  }

  const handleFieldChange = (e) => {
    const { name, value } = e.target
    setFormValues((prev) => ({
      ...prev,
      [name]: name === 'vacantes' ? (value === '' ? '' : Number(value)) : value,
    }))
  }

  const handleSaveOffer = async (targetEstado) => {
    const nextValues = {
      ...formValues,
      estado: targetEstado || formValues.estado,
    }
    const errors = validateOfferForm(nextValues)
    setFormErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSaving(true)
    setFeedback(null)

    try {
      if (editingId) {
        const updated = await updateOffer(editingId, nextValues)
        setOffers((prev) => prev.map((item) => (item.id === editingId ? updated : item)))
        setFeedback({ type: 'success', text: `Oferta "${updated.cargo}" actualizada correctamente.` })
      } else {
        const created = await createOffer(nextValues)
        setOffers((prev) => [created, ...prev])
        setFeedback({ type: 'success', text: `Oferta "${created.cargo}" creada (${created.estado}).` })
      }
      setEditorOpen(false)
      setEditingId(null)
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No fue posible guardar la oferta.' })
    } finally {
      setSaving(false)
    }
  }

  const handleQuickStatusChange = async (offer, newEstado) => {
    setStatusUpdatingId(offer.id)
    setFeedback(null)
    try {
      const updated = await changeOfferStatus(offer.id, { estado: newEstado })
      setOffers((prev) => prev.map((item) => (item.id === offer.id ? updated : item)))
      setFeedback({
        type: 'success',
        text: `Estado de "${updated.cargo}" cambiado a ${updated.estado}.`,
      })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No se pudo cambiar el estado.' })
    } finally {
      setStatusUpdatingId(null)
    }
  }

  const openClosureDialog = (offer) => {
    setClosingOffer(offer)
    setClosureType('Cerrada por cupos')
    setClosureReason('')
    setClosureError('')
  }

  const handleConfirmClosure = async (e) => {
    e.preventDefault()
    if (closureReason.trim().length < 5) {
      setClosureError('Ingresa un motivo de cierre de al menos 5 caracteres.')
      return
    }

    setStatusUpdatingId(closingOffer.id)
    setClosureError('')

    try {
      const updated = await changeOfferStatus(closingOffer.id, {
        estado: closureType,
        motivoCierre: closureReason.trim(),
      })
      setOffers((prev) => prev.map((item) => (item.id === closingOffer.id ? updated : item)))
      setFeedback({
        type: 'success',
        text: `Oferta "${updated.cargo}" marcada como ${updated.estado}.`,
      })
      setClosingOffer(null)
    } catch (err) {
      setClosureError(err.message || 'No fue posible cerrar la oferta.')
    } finally {
      setStatusUpdatingId(null)
    }
  }

  return (
    <div className="dashboard-content">
      <header className="page-heading">
        <div className="page-heading-card">
          <p className="eyebrow">RECLUTAMIENTO AQUACHILE</p>
          <h1>Gestión de ofertas laborales</h1>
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

      {editorOpen && (
        <section
          aria-label={editingId ? 'Editar oferta laboral' : 'Nueva oferta laboral'}
          className="mb-6 rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs"
        >
          <div className="mb-5 flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <h2 className="text-lg font-semibold text-[#0F172A]">
              {editingId ? 'Editar oferta laboral' : 'Nueva oferta laboral'}
            </h2>
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="text-sm font-medium text-[#5A6570] hover:text-[#1A252C]"
            >
              Cancelar
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSaveOffer()
            }}
            noValidate
            className="grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            <div>
              <label htmlFor="offer-cargo" className="field-label">
                Nombre del cargo
              </label>
              <input
                id="offer-cargo"
                name="cargo"
                value={formValues.cargo}
                onChange={handleFieldChange}
                placeholder="Ej. Buzo Intermedio Centro de Cultivo"
                className="form-input"
              />
              {formErrors.cargo && <p className="field-error">{formErrors.cargo}</p>}
            </div>

            <div>
              <label htmlFor="offer-familiaCargo" className="field-label">
                Familia del cargo
              </label>
              <select
                id="offer-familiaCargo"
                name="familiaCargo"
                value={formValues.familiaCargo}
                onChange={handleFieldChange}
                className="form-input"
              >
                <option value="" disabled>
                  Selecciona una familia
                </option>
                {JOB_FAMILIES.map((fam) => (
                  <option key={fam} value={fam}>
                    {fam}
                  </option>
                ))}
              </select>
              {formErrors.familiaCargo && <p className="field-error">{formErrors.familiaCargo}</p>}
            </div>

            <div>
              <label htmlFor="offer-ubicacion" className="field-label">
                Ubicación
              </label>
              <input
                id="offer-ubicacion"
                name="ubicacion"
                value={formValues.ubicacion}
                onChange={handleFieldChange}
                placeholder="Ej. Quellón, Chiloé"
                className="form-input"
              />
              {formErrors.ubicacion && <p className="field-error">{formErrors.ubicacion}</p>}
            </div>

            <div>
              <label htmlFor="offer-modalidad" className="field-label">
                Modalidad
              </label>
              <select
                id="offer-modalidad"
                name="modalidad"
                value={formValues.modalidad}
                onChange={handleFieldChange}
                className="form-input"
              >
                {OFFER_MODALITIES.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod}
                  </option>
                ))}
              </select>
              {formErrors.modalidad && <p className="field-error">{formErrors.modalidad}</p>}
            </div>

            <div>
              <label htmlFor="offer-fechaPublicacion" className="field-label">
                Fecha de publicación
              </label>
              <input
                id="offer-fechaPublicacion"
                type="date"
                name="fechaPublicacion"
                value={formValues.fechaPublicacion}
                onChange={handleFieldChange}
                className="form-input"
              />
              {formErrors.fechaPublicacion && (
                <p className="field-error">{formErrors.fechaPublicacion}</p>
              )}
            </div>

            <div>
              <label htmlFor="offer-fechaCierre" className="field-label">
                Fecha de cierre
              </label>
              <input
                id="offer-fechaCierre"
                type="date"
                name="fechaCierre"
                value={formValues.fechaCierre}
                onChange={handleFieldChange}
                className="form-input"
              />
              {formErrors.fechaCierre && <p className="field-error">{formErrors.fechaCierre}</p>}
            </div>

            <div>
              <label htmlFor="offer-vacantes" className="field-label">
                Vacantes
              </label>
              <input
                id="offer-vacantes"
                type="number"
                min="1"
                max="99"
                name="vacantes"
                value={formValues.vacantes}
                onChange={handleFieldChange}
                className="form-input"
              />
              {formErrors.vacantes && <p className="field-error">{formErrors.vacantes}</p>}
            </div>

            <div>
              <label htmlFor="offer-rangoSalarial" className="field-label">
                Rango salarial
              </label>
              <input
                id="offer-rangoSalarial"
                name="rangoSalarial"
                value={formValues.rangoSalarial}
                onChange={handleFieldChange}
                placeholder="Ej. $1.250.000 - $1.450.000 líquidos"
                className="form-input"
              />
              {formErrors.rangoSalarial && <p className="field-error">{formErrors.rangoSalarial}</p>}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="offer-funciones" className="field-label">
                Funciones del cargo
              </label>
              <textarea
                id="offer-funciones"
                name="funciones"
                rows="3"
                value={formValues.funciones}
                onChange={handleFieldChange}
                placeholder="Describe las responsabilidades y tareas principales..."
                className="form-input"
              />
              {formErrors.funciones && <p className="field-error">{formErrors.funciones}</p>}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="offer-requisitos" className="field-label">
                Requisitos
              </label>
              <textarea
                id="offer-requisitos"
                name="requisitos"
                rows="3"
                value={formValues.requisitos}
                onChange={handleFieldChange}
                placeholder="Formación, experiencia, certificaciones o turnos requeridos..."
                className="form-input"
              />
              {formErrors.requisitos && <p className="field-error">{formErrors.requisitos}</p>}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="offer-beneficios" className="field-label">
                Beneficios
              </label>
              <textarea
                id="offer-beneficios"
                name="beneficios"
                rows="2"
                value={formValues.beneficios}
                onChange={handleFieldChange}
                placeholder="Seguros, alimentación, traslado, bonos..."
                className="form-input"
              />
              {formErrors.beneficios && <p className="field-error">{formErrors.beneficios}</p>}
            </div>

            <div className="mt-2 flex flex-wrap justify-end gap-3 border-t border-[#E2E8F0] pt-4 md:col-span-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveOffer('Borrador')}
                className="rounded border border-[#D1D5DB] bg-white px-4 py-2.5 text-sm font-semibold text-[#2E3E48] hover:border-[#2E3E48] disabled:opacity-60"
              >
                Guardar en borrador
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveOffer('Publicada')}
                className="ui-button-primary px-5 py-2.5 text-sm"
              >
                {saving ? 'Guardando…' : 'Guardar y publicar'}
              </button>
            </div>
          </form>
        </section>
      )}

      {closingOffer && (
        <section
          aria-label="Cerrar oferta laboral"
          className="mb-6 rounded-xl border border-amber-300 bg-amber-50/70 p-5"
        >
          <h2 className="text-base font-semibold text-[#1A252C]">
            Cerrar oferta: {closingOffer.cargo}
          </h2>
          <form onSubmit={handleConfirmClosure} className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label htmlFor="closure-type" className="field-label">
                Tipo de cierre
              </label>
              <select
                id="closure-type"
                value={closureType}
                onChange={(e) => setClosureType(e.target.value)}
                className="form-input"
              >
                <option value="Cerrada por cupos">Cerrada por cupos</option>
                <option value="Cerrada administrativamente">Cerrada administrativamente</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="closure-reason" className="field-label">
                Motivo del cierre
              </label>
              <input
                id="closure-reason"
                value={closureReason}
                onChange={(e) => setClosureReason(e.target.value)}
                placeholder="Ej. Vacantes cubiertas con terna finalista / Reestructuración de dotación"
                className="form-input"
              />
              {closureError && <p className="field-error">{closureError}</p>}
            </div>

            <div className="flex justify-end gap-2 md:col-span-3">
              <button
                type="button"
                onClick={() => setClosingOffer(null)}
                className="rounded border border-[#D1D5DB] bg-white px-4 py-2 text-xs font-semibold text-[#2E3E48]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={statusUpdatingId === closingOffer.id}
                className="ui-button-primary px-4 py-2 text-xs"
              >
                Confirmar cierre
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="requests-section" aria-label="Listado administrativo de ofertas">
        <div className="section-heading">
          <div className="section-title-line">
            <h2>Ofertas registradas</h2>
            <span className="result-count">{offers.length}</span>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="ui-button-primary px-4 py-2 text-xs"
          >
            + Nueva oferta
          </button>
        </div>

        {error && (
          <div className="p-5 text-sm text-[#DC2626]" role="alert">
            {error}
          </div>
        )}

        {loading && (
          <div className="p-5">
            <div className="skeleton skeleton-table" />
          </div>
        )}

        {!loading && !error && offers.length === 0 && (
          <p className="empty-state">No hay ofertas creadas todavía.</p>
        )}

        {!loading && !error && offers.length > 0 && (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Cargo</th>
                  <th>Familia</th>
                  <th>Ubicación / Modalidad</th>
                  <th>Vacantes</th>
                  <th>Cierre</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {offers.map((offer) => {
                  const busy = statusUpdatingId === offer.id
                  const closed = isOfferClosed(offer.estado)

                  return (
                    <tr key={offer.id}>
                      <td>
                        <strong className="font-semibold text-[#0F172A]">{offer.cargo}</strong>
                        {offer.motivoCierre && (
                          <div className="text-xs text-[#64748B]">Motivo: {offer.motivoCierre}</div>
                        )}
                      </td>
                      <td>{offer.familiaCargo}</td>
                      <td>
                        {offer.ubicacion} · {offer.modalidad}
                      </td>
                      <td>{offer.vacantes}</td>
                      <td>{formatDate(offer.fechaCierre)}</td>
                      <td>
                        <span className={offerStatusBadgeClass(offer.estado)}>{offer.estado}</span>
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openEditForm(offer)}
                            className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#334155] hover:border-[#0F172A]"
                          >
                            Editar
                          </button>

                          {offer.estado !== 'Publicada' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleQuickStatusChange(offer, 'Publicada')}
                              className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                            >
                              Publicar
                            </button>
                          )}

                          {offer.estado === 'Publicada' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleQuickStatusChange(offer, 'Despublicada')}
                              className="rounded border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                            >
                              Despublicar
                            </button>
                          )}

                          {offer.estado !== 'Borrador' && !closed && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleQuickStatusChange(offer, 'Borrador')}
                              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              A borrador
                            </button>
                          )}

                          {!closed && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => openClosureDialog(offer)}
                              className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                            >
                              Cerrar
                            </button>
                          )}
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
  )
}
