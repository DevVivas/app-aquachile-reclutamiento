import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ROUTES } from '@/constants/routes.js'
import { getPublicOfferById } from '@/services/ofertasService.js'
import { formatDate } from '@/utils/formatDate.js'

export default function DetalleOfertaPage() {
  const { id } = useParams()
  const [offer, setOffer] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    getPublicOfferById(id, { signal: controller.signal })
      .then((data) => {
        setOffer(data)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setError(err.message || 'No fue posible cargar el detalle de la oferta.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [id])

  return (
    <div className="min-h-screen bg-[#F4F6F8] text-[#1A252C]">
      <img src="/barra.png" alt="" aria-hidden="true" className="block h-auto w-full" />

      <header className="border-b border-[#D1D5DB] bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <Link to={ROUTES.HOME} aria-label="AquaChile, volver a ofertas">
            <img src="/aquachile-logo.webp" alt="AquaChile" className="h-auto w-44 sm:w-52" />
          </Link>
          <Link
            to={ROUTES.HOME}
            className="text-sm font-semibold text-[#2E3E48] underline-offset-4 hover:text-[#D94E1F] hover:underline"
          >
            ← Volver a ofertas
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {loading && (
          <div className="rounded-lg border border-[#D1D5DB] bg-white p-8 text-center text-sm text-[#5A6570]">
            Cargando información de la oferta…
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-white p-6 text-center"
          >
            <h1 className="text-lg font-semibold text-[#1A252C]">Oferta no disponible</h1>
            <p className="mt-2 text-sm text-[#DC2626]">{error}</p>
            <Link
              to={ROUTES.HOME}
              className="ui-button-primary mt-4 inline-block px-5 py-2.5 text-sm"
            >
              Ver ofertas vigentes
            </Link>
          </div>
        )}

        {!loading && !error && offer && (
          <article className="rounded-lg border border-[#D1D5DB] bg-white p-6 shadow-xs sm:p-9">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E7EB] pb-6">
              <div>
                <span className="inline-block rounded-full bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#4A6070] ring-1 ring-[#D1D5DB]">
                  {offer.familiaCargo}
                </span>
                <h1 className="mt-3 text-2xl font-bold text-[#1A252C] sm:text-3xl">
                  {offer.cargo}
                </h1>
                <p className="mt-1 text-sm text-[#5A6570]">
                  {offer.ubicacion} · {offer.modalidad}
                </p>
              </div>

              <Link
                to={`${ROUTES.APPLY}?oferta=${offer.id}`}
                className="ui-button-primary px-6 py-3 text-sm"
              >
                Postular a esta oferta
              </Link>
            </div>

            <dl className="mt-6 grid grid-cols-1 gap-4 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[#5A6570]">
                  Ubicación
                </dt>
                <dd className="mt-1 text-sm font-medium text-[#1A252C]">{offer.ubicacion}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[#5A6570]">
                  Modalidad
                </dt>
                <dd className="mt-1 text-sm font-medium text-[#1A252C]">{offer.modalidad}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[#5A6570]">
                  Vacantes disponibles
                </dt>
                <dd className="mt-1 text-sm font-medium text-[#1A252C]">
                  {offer.vacantes} {offer.vacantes === 1 ? 'cupo' : 'cupos'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[#5A6570]">
                  Rango salarial
                </dt>
                <dd className="mt-1 text-sm font-medium text-[#1A252C]">{offer.rangoSalarial}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[#5A6570]">
                  Fecha de publicación
                </dt>
                <dd className="mt-1 text-sm font-medium text-[#1A252C]">
                  {formatDate(offer.fechaPublicacion)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[#5A6570]">
                  Fecha de cierre
                </dt>
                <dd className="mt-1 text-sm font-medium text-[#1A252C]">
                  {formatDate(offer.fechaCierre)}
                </dd>
              </div>
            </dl>

            <div className="mt-8 space-y-6">
              <section>
                <h2 className="text-lg font-semibold text-[#2E3E48]">Funciones principales</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#1A252C]">
                  {offer.funciones}
                </p>
              </section>

              <section>
                <h2 className="text-lg font-semibold text-[#2E3E48]">Requisitos del cargo</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#1A252C]">
                  {offer.requisitos}
                </p>
              </section>

              <section>
                <h2 className="text-lg font-semibold text-[#2E3E48]">Beneficios AquaChile</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#1A252C]">
                  {offer.beneficios}
                </p>
              </section>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E7EB] pt-6">
              <Link
                to={ROUTES.HOME}
                className="text-sm font-medium text-[#5A6570] underline-offset-4 hover:text-[#1A252C] hover:underline"
              >
                ← Volver al listado de ofertas
              </Link>
              <Link
                to={`${ROUTES.APPLY}?oferta=${offer.id}`}
                className="ui-button-primary px-6 py-3 text-sm"
              >
                Postular ahora
              </Link>
            </div>
          </article>
        )}
      </main>
    </div>
  )
}
