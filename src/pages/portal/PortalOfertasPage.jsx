import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { JOB_FAMILIES } from '@/constants/jobFamilies.js'
import { OFFER_MODALITIES } from '@/constants/offers.js'
import { ROUTES } from '@/constants/routes.js'
import { getPublicOffers } from '@/services/ofertasService.js'
import { formatDate } from '@/utils/formatDate.js'

export default function PortalOfertasPage() {
  const [offers, setOffers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [searchTerm, setSearchTerm] = useState('')
  const [familyFilter, setFamilyFilter] = useState('')
  const [modalityFilter, setModalityFilter] = useState('')
  const [locationFilter, setLocationFilter] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    getPublicOffers({}, { signal: controller.signal })
      .then((data) => {
        setOffers(Array.isArray(data) ? data : [])
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setError(err.message || 'No fue posible cargar las ofertas disponibles.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [])

  const locations = useMemo(() => {
    const unique = new Set(offers.map((item) => item.ubicacion).filter(Boolean))
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'es'))
  }, [offers])

  const filteredOffers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    return offers.filter((offer) => {
      if (familyFilter && offer.familiaCargo !== familyFilter) return false
      if (modalityFilter && offer.modalidad !== modalityFilter) return false
      if (locationFilter && offer.ubicacion !== locationFilter) return false
      if (query) {
        const haystack = `${offer.cargo} ${offer.ubicacion} ${offer.familiaCargo} ${offer.requisitos}`.toLowerCase()
        if (!haystack.includes(query)) return false
      }
      return true
    })
  }, [offers, searchTerm, familyFilter, modalityFilter, locationFilter])

  const hasActiveFilters = Boolean(searchTerm || familyFilter || modalityFilter || locationFilter)

  const clearFilters = () => {
    setSearchTerm('')
    setFamilyFilter('')
    setModalityFilter('')
    setLocationFilter('')
  }

  return (
    <div className="min-h-screen bg-[#F4F6F8] text-[#1A252C]">
      <img src="/barra.png" alt="" aria-hidden="true" className="block h-auto w-full" />

      <header className="border-b border-[#D1D5DB] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <Link
            to={ROUTES.HOME}
            aria-label="AquaChile, inicio portal de empleos"
            className="rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D94E1F]"
          >
            <img src="/aquachile-logo.webp" alt="AquaChile" className="h-auto w-44 sm:w-52" />
          </Link>

          <nav aria-label="Enlaces principales" className="flex flex-wrap items-center gap-3">
            <Link
              to={ROUTES.APPLY}
              className="rounded border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-medium text-[#2E3E48] transition hover:border-[#2E3E48]"
            >
              Postulación espontánea
            </Link>
            <Link
              to={ROUTES.LOGIN}
              className="rounded bg-[#2E3E48] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#3A4D59]"
            >
              Acceso interno
            </Link>
          </nav>
        </div>
      </header>

      <section className="border-b border-[#D1D5DB] bg-[#2E3E48] text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#F08A5D]">
            Trabaja con nosotros · Sur de Chile
          </p>
          <h1 className="mt-2 text-2xl font-bold leading-tight sm:text-4xl">
            Ofertas laborales en AquaChile
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
            Explora nuestras vacantes vigentes en centros de cultivo, plantas de proceso y oficinas
            administrativas. Revisa el detalle de cada cargo y postula directamente en línea.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <section
          aria-label="Búsqueda y filtros de ofertas"
          className="rounded-lg border border-[#D1D5DB] bg-white p-4 shadow-xs sm:p-6"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="offer-search" className="field-label">
                Buscar cargo o palabra clave
              </label>
              <input
                id="offer-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Ej. Buzo, Planta, Analista…"
                className="form-input"
              />
            </div>

            <div>
              <label htmlFor="offer-family" className="field-label">
                Familia del cargo
              </label>
              <select
                id="offer-family"
                value={familyFilter}
                onChange={(e) => setFamilyFilter(e.target.value)}
                className="form-input"
              >
                <option value="">Todas las familias</option>
                {JOB_FAMILIES.map((family) => (
                  <option key={family} value={family}>
                    {family}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="offer-modality" className="field-label">
                Modalidad
              </label>
              <select
                id="offer-modality"
                value={modalityFilter}
                onChange={(e) => setModalityFilter(e.target.value)}
                className="form-input"
              >
                <option value="">Todas las modalidades</option>
                {OFFER_MODALITIES.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="offer-location" className="field-label">
                Ubicación
              </label>
              <select
                id="offer-location"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="form-input"
              >
                <option value="">Todas las ubicaciones</option>
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-4 text-sm">
            <p className="text-[#5A6570]" aria-live="polite">
              {loading
                ? 'Cargando vacantes disponibles…'
                : `${filteredOffers.length} ${filteredOffers.length === 1 ? 'oferta disponible' : 'ofertas disponibles'}`}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="font-semibold text-[#D94E1F] underline-offset-4 hover:underline"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-[#DC2626]"
          >
            {error}
          </div>
        )}

        {!loading && !error && filteredOffers.length === 0 && (
          <div className="mt-6 rounded-lg border border-[#D1D5DB] bg-white p-8 text-center">
            <h2 className="text-lg font-semibold text-[#1A252C]">
              No encontramos ofertas con los filtros seleccionados
            </h2>
            <p className="mt-1 text-sm text-[#5A6570]">
              Prueba ajustando los criterios de búsqueda o limpia los filtros activos.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="ui-button-primary mt-4 px-5 py-2.5 text-sm"
              >
                Mostrar todas las ofertas
              </button>
            )}
          </div>
        )}

        <section aria-label="Listado de ofertas laborales" className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredOffers.map((offer) => (
            <article
              key={offer.id}
              className="flex flex-col justify-between rounded-lg border border-[#D1D5DB] bg-white p-6 shadow-xs transition hover:border-[#2E3E48]/50"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#4A6070] ring-1 ring-[#D1D5DB]">
                    {offer.familiaCargo}
                  </span>
                  <span className="text-xs font-medium text-[#5A6570]">
                    {offer.vacantes} {offer.vacantes === 1 ? 'vacante' : 'vacantes'}
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-semibold text-[#1A252C]">
                  <Link
                    to={`/ofertas/${offer.id}`}
                    className="underline-offset-4 hover:text-[#D94E1F] hover:underline"
                  >
                    {offer.cargo}
                  </Link>
                </h2>

                <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-[#5A6570]">
                  <div>
                    <dt className="font-semibold text-[#1A252C]">Ubicación</dt>
                    <dd>{offer.ubicacion}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#1A252C]">Modalidad</dt>
                    <dd>{offer.modalidad}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#1A252C]">Rango salarial</dt>
                    <dd>{offer.rangoSalarial}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#1A252C]">Cierre postulación</dt>
                    <dd>{formatDate(offer.fechaCierre)}</dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4">
                <span className="text-xs text-[#5A6570]">
                  Publicada el {formatDate(offer.fechaPublicacion)}
                </span>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/ofertas/${offer.id}`}
                    className="rounded border border-[#D1D5DB] px-3.5 py-2 text-xs font-semibold text-[#2E3E48] transition hover:border-[#2E3E48]"
                  >
                    Ver detalle
                  </Link>
                  <Link
                    to={`${ROUTES.APPLY}?oferta=${offer.id}`}
                    className="ui-button-primary px-4 py-2 text-xs"
                  >
                    Postular
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </section>
      </main>
    </div>
  )
}
