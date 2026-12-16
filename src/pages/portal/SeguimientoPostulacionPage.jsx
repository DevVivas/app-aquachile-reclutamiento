import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ROUTES } from '@/constants/routes.js'
import { getPublicPostulacionTracking } from '@/services/carpetaService.js'

const STAGE_STEPS = ['Pendiente', 'En evaluación', 'Completada']

const STATUS_BADGE = {
  Pendiente: 'bg-amber-50 text-amber-800 border-amber-200',
  'En evaluación': 'bg-sky-50 text-sky-800 border-sky-200',
  Completada: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Descartada: 'bg-slate-200 text-slate-700 border-slate-300',
}

export default function SeguimientoPostulacionPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialCode = searchParams.get('codigo')?.trim().toUpperCase() || ''

  const [codigoInput, setCodigoInput] = useState(initialCode)
  const [tracking, setTracking] = useState(null)
  const [loading, setLoading] = useState(Boolean(initialCode))
  const [error, setError] = useState('')

  useEffect(() => {
    if (!initialCode) {
      setTracking(null)
      setLoading(false)
      return
    }

    const controller = new AbortController()
    setLoading(true)
    setError('')

    getPublicPostulacionTracking(initialCode, { signal: controller.signal })
      .then((data) => {
        setTracking(data)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setTracking(null)
        setError(err.message || 'No fue posible consultar el estado de la postulación.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [initialCode])

  const handleSearch = (e) => {
    e.preventDefault()
    const clean = codigoInput.trim().toUpperCase()
    if (!clean) {
      setError('Ingresa el código de seguimiento recibido al postular (ej. AQ-2026-1A2B3C4D).')
      return
    }
    setSearchParams({ codigo: clean })
  }

  const activeStepIndex = tracking
    ? STAGE_STEPS.indexOf(tracking.estadoActual)
    : -1

  return (
    <div className="formulario-background flex min-h-screen flex-col text-slate-900">
      <img src="/barra.png" alt="" aria-hidden="true" className="block h-auto w-full" />

      <main className="relative z-10 mx-auto mt-8 w-full max-w-2xl flex-1 px-4 pb-12 sm:mt-12">
        <div className="mb-4 flex items-center justify-between text-sm">
          <Link
            to={ROUTES.HOME}
            className="font-medium text-[#2E3E48] underline-offset-4 hover:text-[#D94E1F] hover:underline"
          >
            ← Volver al portal de ofertas
          </Link>
        </div>

        <section className="form-card">
          <header className="mb-6 flex flex-col items-center text-center">
            <Link to={ROUTES.HOME} aria-label="AquaChile">
              <img src="/aquachile-logo.webp" alt="AquaChile" className="h-auto w-48 sm:w-56" />
            </Link>
            <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-[#D94E1F]">
              ESTADO DE AVANCE EN POSTULACIÓN
            </p>
            <h1 className="mt-1 text-xl font-bold text-[#1A252C] sm:text-2xl">
              Consulta el estado de tu postulación
            </h1>
            <p className="mt-1 text-sm text-[#5A6570]">
              Ingresa el código único entregado al registrar tu currículum para conocer la etapa
              actual del proceso.
            </p>
          </header>

          <form onSubmit={handleSearch} noValidate className="flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <label htmlFor="tracking-code" className="sr-only">
                Código de seguimiento
              </label>
              <input
                id="tracking-code"
                type="text"
                value={codigoInput}
                onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
                placeholder="Ej. AQ-2026-1A2B3C4D"
                className="form-input font-mono uppercase"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="ui-button-primary px-6 py-2.5 text-sm"
            >
              {loading ? 'Consultando…' : 'Consultar avance'}
            </button>
          </form>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]"
            >
              {error}
            </div>
          )}

          {tracking && !loading && (
            <div className="mt-6 space-y-6 border-t border-slate-200 pt-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Código {tracking.codigoSeguimiento} · {tracking.postulante}
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-[#1A252C]">{tracking.cargo}</h2>
                  <p className="text-xs text-[#5A6570]">
                    {tracking.familiaCargo}
                    {tracking.oferta ? ` · ${tracking.oferta.ubicacion} · ${tracking.oferta.modalidad}` : ''}
                  </p>
                </div>
                <span
                  className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${
                    STATUS_BADGE[tracking.estadoActual] || 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {tracking.estadoActual}
                </span>
              </div>

              <div className="rounded-lg bg-[#F8FAFC] p-4 text-sm text-[#1A252C]">
                {tracking.descripcionEstado}
              </div>

              {tracking.estadoActual !== 'Descartada' && (
                <ol
                  aria-label="Etapas del proceso"
                  className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                >
                  {STAGE_STEPS.map((step, index) => {
                    const completed = activeStepIndex >= index
                    return (
                      <li
                        key={step}
                        className={`rounded-lg border px-3 py-2.5 text-xs font-semibold ${
                          completed
                            ? 'border-[#D94E1F]/40 bg-[#FDF1EC] text-[#C03F14]'
                            : 'border-slate-200 bg-white text-[#64748B]'
                        }`}
                      >
                        <span className="block text-[10px] uppercase tracking-wider">
                          Etapa {index + 1}
                        </span>
                        {step}
                      </li>
                    )
                  })}
                </ol>
              )}

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Bitácora de hitos
                </h3>
                <ul className="mt-3 space-y-2.5">
                  {tracking.historial.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="font-semibold text-[#0F172A]">{item.estado}</strong>
                        <span className="text-[#64748B]">
                          {new Date(item.fecha).toLocaleDateString('es-CL')}
                        </span>
                      </div>
                      <p className="mt-1 text-[#2E3E48]">{item.descripcion}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>
      </main>

      <footer className="landscape-footer">
        <img src="/paisaje.png" alt="" aria-hidden="true" className="block h-auto w-full" />
        <img src="/barra.png" alt="" aria-hidden="true" className="landscape-footer-bar" />
      </footer>
    </div>
  )
}
