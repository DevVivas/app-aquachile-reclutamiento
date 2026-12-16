import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import FormAlert from './components/FormAlert.jsx'
import FormField from './components/FormField.jsx'
import ValidatedTextInput from './components/ValidatedTextInput.jsx'
import { JOB_FAMILIES } from '@/constants/jobFamilies.js'
import { ROUTES } from '@/constants/routes.js'
import { getPublicCatalog } from '@/services/catalogoService.js'
import { getPublicOfferById } from '@/services/ofertasService.js'
import {
  CANDIDATE_NAME_MAX_LENGTH,
  CANDIDATE_NAME_MIN_LENGTH,
  JOB_TITLE_MIN_LENGTH,
  JOB_TITLE_MAX_LENGTH,
  validateCandidateName,
  validateJobTitle,
} from './constants.js'
import { useEvaluacionForm } from './hooks/useEvaluacionForm.js'

export default function FormularioPage() {
  const [searchParams] = useSearchParams()
  const ofertaIdParam = searchParams.get('oferta')?.trim() || ''

  const [linkedOffer, setLinkedOffer] = useState(null)
  const [offerLoading, setOfferLoading] = useState(Boolean(ofertaIdParam))
  const [offerError, setOfferError] = useState('')
  const [availableFamilies, setAvailableFamilies] = useState(JOB_FAMILIES)
  const [catalogCargos, setCatalogCargos] = useState([])

  useEffect(() => {
    const controller = new AbortController()
    getPublicCatalog({ signal: controller.signal })
      .then((catalog) => {
        if (Array.isArray(catalog?.rubros) && catalog.rubros.length > 0) {
          setAvailableFamilies(catalog.rubros.map((r) => r.nombre))
        }
        if (Array.isArray(catalog?.cargos)) {
          setCatalogCargos(catalog.cargos)
        }
      })
      .catch(() => {
        // Mantiene respaldo estático si aún no responde el catálogo
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!ofertaIdParam) {
      setLinkedOffer(null)
      setOfferLoading(false)
      setOfferError('')
      return
    }

    const controller = new AbortController()
    setOfferLoading(true)
    setOfferError('')

    getPublicOfferById(ofertaIdParam, { signal: controller.signal })
      .then((offer) => {
        setLinkedOffer(offer)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setLinkedOffer(null)
        setOfferError(err.message || 'No fue posible cargar la oferta seleccionada.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setOfferLoading(false)
      })

    return () => controller.abort()
  }, [ofertaIdParam])

  const {
    formData,
    loading,
    message,
    success,
    createdFolder,
    fileInputRef,
    handleInputChange,
    handleBlur,
    handleFileChange,
    handleSubmit,
    closeSuccess,
    validationErrors,
  } = useEvaluacionForm(linkedOffer)
  const successDialogRef = useRef(null)

  useEffect(() => {
    if (success && successDialogRef.current && !successDialogRef.current.open) {
      successDialogRef.current.showModal()
    }
  }, [success])

  const familyOptions =
    linkedOffer && !availableFamilies.includes(linkedOffer.familiaCargo)
      ? [linkedOffer.familiaCargo, ...availableFamilies]
      : availableFamilies

  const suggestedCargosForFamily = catalogCargos.filter(
    (c) => !formData.jobFamily || c.familiaCargo === formData.jobFamily,
  )

  return (
    <div className="formulario-background flex min-h-screen flex-col text-slate-900">
      <img src="/barra.png" alt="" aria-hidden="true" className="block h-auto w-full" />
      <main className="relative z-10 mx-auto mt-8 w-full max-w-xl flex-1 px-4 pb-12 sm:mt-12">
        <div className="mb-4 flex items-center justify-between text-sm">
          <Link
            to={linkedOffer ? `/ofertas/${linkedOffer.id}` : ROUTES.HOME}
            className="font-medium text-[#2E3E48] underline-offset-4 hover:text-[#D94E1F] hover:underline"
          >
            ← {linkedOffer ? 'Volver al detalle de la oferta' : 'Ver ofertas laborales'}
          </Link>
        </div>

        <section className="form-card">
          <header className="mb-6 flex flex-col items-center text-center">
            <Link
              to={ROUTES.HOME}
              aria-label="AquaChile, ir al portal de ofertas"
              className="rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
            >
              <img
                src="/aquachile-logo.webp"
                alt="AquaChile"
                className="h-auto w-56 sm:w-64"
              />
            </Link>
            <h1 className="mt-4 text-xl font-semibold text-[#1A252C]">
              {linkedOffer ? 'Postulación a oferta laboral' : 'Solicitud de evaluación psicolaboral'}
            </h1>
          </header>

          {offerLoading && (
            <p className="mb-4 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Cargando datos de la oferta…
            </p>
          )}

          {offerError && <FormAlert type="error">{offerError}</FormAlert>}

          {linkedOffer && !offerLoading && (
            <div className="mb-6 rounded-md border border-[#D94E1F]/30 bg-[#FDF1EC] p-4 text-sm text-[#1A252C]">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#C03F14]">
                Postulando a la vacante
              </p>
              <p className="mt-1 text-base font-semibold">{linkedOffer.cargo}</p>
              <p className="mt-0.5 text-xs text-[#5A6570]">
                {linkedOffer.familiaCargo} · {linkedOffer.ubicacion} · {linkedOffer.modalidad}
              </p>
            </div>
          )}

          {message && <FormAlert type={message.type}>{message.text}</FormAlert>}

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
            <ValidatedTextInput
              id="candidateName"
              name="candidateName"
              label="Nombre completo del candidato"
              hint={`Entre ${CANDIDATE_NAME_MIN_LENGTH} y ${CANDIDATE_NAME_MAX_LENGTH} caracteres.`}
              placeholder="Ej. María González Pérez"
              value={formData.candidateName}
              minLength={CANDIDATE_NAME_MIN_LENGTH}
              maxLength={CANDIDATE_NAME_MAX_LENGTH}
              isValid={
                formData.candidateName.trim().length > 0 &&
                !validateCandidateName(formData.candidateName)
              }
              validationError={validationErrors.candidateName}
              onChange={handleInputChange}
              onBlur={handleBlur}
            />

            <FormField
              label="Familia del cargo"
              htmlFor="jobFamily"
              error={validationErrors.jobFamily}
            >
              <select
                id="jobFamily"
                name="jobFamily"
                required
                disabled={Boolean(linkedOffer)}
                value={formData.jobFamily}
                onChange={handleInputChange}
                onBlur={handleBlur}
                aria-invalid={Boolean(validationErrors.jobFamily)}
                aria-describedby={validationErrors.jobFamily ? 'jobFamily-feedback' : undefined}
                className="form-input disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600"
              >
                <option value="" disabled>
                  Selecciona una familia
                </option>
                {familyOptions.map((family) => (
                  <option key={family} value={family}>
                    {family}
                  </option>
                ))}
              </select>
            </FormField>

            <div>
              <ValidatedTextInput
                id="jobTitle"
                name="jobTitle"
                label="Nombre del cargo"
                placeholder="Ej. Jefe de Planta"
                value={formData.jobTitle}
                minLength={JOB_TITLE_MIN_LENGTH}
                maxLength={JOB_TITLE_MAX_LENGTH}
                readOnly={Boolean(linkedOffer)}
                isValid={
                  formData.jobTitle.trim().length > 0 &&
                  !validateJobTitle(formData.jobTitle)
                }
                validationError={validationErrors.jobTitle}
                onChange={handleInputChange}
                onBlur={handleBlur}
              />
              {!linkedOffer && suggestedCargosForFamily.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-[#5A6570]">Cargos del catálogo:</span>
                  {suggestedCargosForFamily.slice(0, 6).map((cargo) => (
                    <button
                      key={cargo.id}
                      type="button"
                      onClick={() =>
                        handleInputChange({
                          target: { name: 'jobTitle', value: cargo.nombre },
                        })
                      }
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-[#2E3E48] hover:border-[#D94E1F] hover:text-[#D94E1F]"
                    >
                      {cargo.nombre}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <FormField
              label="Curriculum Vitae"
              htmlFor="cvFile"
              error={validationErrors.cvFile}
            >
              <div className="file-picker">
                <input
                  id="cvFile"
                  ref={fileInputRef}
                  type="file"
                  name="cvFile"
                  required
                  accept=".pdf,.doc,.docx"
                  onChange={handleFileChange}
                  aria-invalid={Boolean(validationErrors.cvFile)}
                  aria-describedby={
                    validationErrors.cvFile ? 'cvFile-help cvFile-feedback' : 'cvFile-help'
                  }
                  className="file-picker-input"
                />
                <label className="file-picker-button" htmlFor="cvFile">
                  Seleccionar archivo
                </label>
                <p id="cvFile-help" aria-live="polite" className="file-picker-name">
                  {formData.cvFile?.name ?? 'PDF o Word de hasta 10 MB, ningún archivo seleccionado'}
                </p>
              </div>
            </FormField>

            <button
              type="submit"
              disabled={loading || offerLoading || Boolean(offerError)}
              className="ui-button-primary mt-2 w-full px-4 py-3.5 text-base"
            >
              {loading
                ? 'Enviando solicitud…'
                : linkedOffer
                  ? 'Enviar postulación'
                  : 'Iniciar evaluación'}
            </button>
          </form>
        </section>
      </main>
      <dialog
        ref={successDialogRef}
        className="success-dialog"
        aria-labelledby="success-dialog-title"
        onClose={closeSuccess}
      >
        <div className="success-dialog-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="m6 12.5 4 4L18.5 8" />
          </svg>
        </div>
        <h2 id="success-dialog-title">
          {linkedOffer ? 'Postulación enviada' : 'Solicitud enviada'}
        </h2>
        <p>
          {linkedOffer
            ? `Tu postulación al cargo ${linkedOffer.cargo} se ha registrado correctamente.`
            : 'Tu solicitud se ha enviado correctamente.'}
        </p>
        {createdFolder?.folderCode && (
          <div className="space-y-2">
            <p className="rounded bg-slate-100 px-3 py-2 text-xs font-semibold text-[#1A252C]">
              Código de seguimiento: {createdFolder.folderCode}
            </p>
            <Link
              to={`${ROUTES.TRACKING}?codigo=${encodeURIComponent(createdFolder.folderCode)}`}
              className="inline-block text-xs font-semibold text-[#D94E1F] underline"
            >
              Consultar estado de avance en línea →
            </Link>
          </div>
        )}
        <button
          type="button"
          autoFocus
          className="ui-button-primary success-dialog-button"
          onClick={() => successDialogRef.current?.close()}
        >
          Aceptar
        </button>
      </dialog>
      <footer className="landscape-footer">
        <img src="/paisaje.webp" alt="" aria-hidden="true" className="block h-auto w-full" />
        <img src="/barra.png" alt="" aria-hidden="true" className="landscape-footer-bar" />
      </footer>
    </div>
  )
}
