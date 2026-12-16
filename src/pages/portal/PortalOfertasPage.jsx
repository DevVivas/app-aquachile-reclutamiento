import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { JOB_FAMILIES } from '@/constants/jobFamilies.js'
import { ROUTES } from '@/constants/routes.js'
import { getPublicCatalog } from '@/services/catalogoService.js'
import { getPublicOffers } from '@/services/ofertasService.js'

const MODALIDADES = ['Presencial', 'Híbrido', 'Remoto', 'Turnos / Faena']

export default function PortalOfertasPage() {
  const [offers, setOffers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [familyOptions, setFamilyOptions] = useState(JOB_FAMILIES)

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedFamily, setSelectedFamily] = useState('')
  const [selectedModality, setSelectedModality] = useState('')
  const [selectedLocation, setSelectedLocation] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    Promise.all([
      getPublicOffers({}, { signal: controller.signal }),
      getPublicCatalog({ signal: controller.signal }).catch(() => null),
    ])
      .then(([offersData, catalogData]) => {
        setOffers(offersData)
        if (Array.isArray(catalogData?.rubros) && catalogData.rubros.length > 0) {
          setFamilyOptions(catalogData.rubros.map((r) => r.nombre))
        }
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setError(err.message || 'No fue posible cargar las ofertas laborales.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [])

  const locations = useMemo(() => {
    return Array.from(new Set(offers.map((o) => o.ubicacion).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b),
    )
  }, [offers])

  const filteredOffers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    return offers.filter((offer) => {
      if (selectedFamily && offer.familiaCargo !== selectedFamily) return false
      if (selectedModality && offer.modalidad !== selectedModality) return false
      if (selectedLocation && offer.ubicacion !== selectedLocation) return false
      if (query) {
        const haystack = `${offer.cargo} ${offer.familiaCargo} ${offer.ubicacion} ${offer.requisitos}`.toLowerCase()
        if (!haystack.includes(query)) return false
      }
      return true
    })
  }, [offers, searchTerm, selectedFamily, selectedModality, selectedLocation])

  const hasActiveFilters = Boolean(
    searchTerm.trim() || selectedFamily || selectedModality || selectedLocation,
  )

  const clearFilters = () => {
    setSearchTerm('')
    setSelectedFamily('')
    setSelectedModality('')
    setSelectedLocation('')
  }

  return (
    <div className="formulario-background flex min-h-screen flex-col text-slate-900">
      <img src="/barra.png" alt="" aria-hidden="true" className="block h-auto w-full" />

      <header className="relative z-10 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link
            to={ROUTES.HOME}
            aria-label="AquaChile, portal de oportunidades laborales"
            className="flex items-center gap-3 rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
          >
            <img src="/aquachile-logo.webp" alt="AquaChile" className="h-auto w-44 sm:w-52" />
          </Link>

          <nav aria-label="Navegación pública" className="flex flex-wrap items-center gap-3">
            <Link
              to={ROUTES.TRACKING}
              className="rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-semibold text-[#2E3E48] transition hover:border-[#D94E1F] hover:text-[#D94E1F]"
            >
              Seguir mi postulación
            </Link>
            <Link
              to={ROUTES.APPLY}
              className="rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-semibold text-[#2E3E48] transition hover:border-[#D94E1F] hover:text-[#D94E1F]"
            >
              Postulación espontánea
            </Link>
            <Link
              to={ROUTES.LOGIN}
              className="text-sm font-medium text-[#5A6570] underline-offset-4 hover:text-[#D94E1F] hover:underline"
            >
              Acceso interno
            </Link>
          </nav>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <section className="mb-8 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D94E1F]">
            TRABAJA CON NOSOTROS · AQUACHILE
          </p>
          <h1 className="mt-2 text-2xl font-bold text-[#1A252C] sm:text-3xl">
            Ofertas laborales vigentes
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#5A6570] sm:text-base">
            Explora nuestras vacantes abiertas en centros de cultivo, plantas de proceso y áreas
            corporativas. Postula directamente en línea con tu currículum.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="portal-search" className="field-label">
                Buscar cargo o palabra clave
              </label>
              <input
                id="portal-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Ej. Jefe de Centro, Mantención…"
                className="form-input"
              />
            </div>

            <div>
              <label htmlFor="portal-family" className="field-label">
                Familia de cargo
              </label>
              <select
                id="portal-family"
                value={selectedFamily}
                onChange={(e) => setSelectedFamily(e.target.value)}
                className="form-input"
              >
                <option value="">Todas las familias</option>
                {familyOptions.map((family) => (
                  <option key={family} value={family}>
                    {family}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="portal-location" className="field-label">
                Ubicación
              </label>
              <select
                id="portal-location"
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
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

            <div>
              <label htmlFor="portal-modality" className="field-label">
                Modalidad
              </label>
              <select
                id="portal-modality"
                value={selectedModality}
                onChange={(e) => setSelectedModality(e.target.value)}
                className="form-input"
              >
                <option value="">Todas las modalidades</option>
                {MODALIDADES.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-[#5A6570]">
              <span>
                Mostrando {filteredOffers.length} de {offers.length} ofertas publicadas
              </span>
              <button
                type="button"
                onClick={clearFilters}
                className="font-semibold text-[#D94E1F] hover:underline"
              >
                Limpiar filtros
              </button>
            </div>
          )}
        </section>

        {loading && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-[#5A6570]">
            Cargando ofertas laborales disponibles…
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-[#DC2626]"
          >
            {error}
          </div>
        )}

        {!loading && !error && filteredOffers.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
            <h2 className="text-base font-semibold text-[#1A252C]">
              No encontramos ofertas con esos criterios
            </h2>
            <p className="mt-1 text-sm text-[#5A6570]">
              Puedes ampliar tu búsqueda o enviarnos tu currículum mediante postulación abierta.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#2E3E48]"
                >
                  Ver todas las ofertas
                </button>
              )}
              <Link to={ROUTES.APPLY} className="ui-button-primary px-4 py-2 text-sm">
                Postular de forma abierta
              </Link>
            </div>
          </div>
        )}

        {!loading && !error && filteredOffers.length > 0 && (
          <section aria-label="Listado de ofertas publicadas" className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredOffers.map((offer) => (
              <article
                key={offer.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-[#D94E1F]/50 hover:shadow-md"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex rounded-full bg-[#FDF1EC] px-3 py-0.5 text-xs font-semibold text-[#C03F14]">
                      {offer.familiaCargo}
                    </span>
                    <span className="text-xs text-[#64748B]">
                      Publicada: {offer.fechaPublicacion}
                    </span>
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-[#1A252C]">{offer.cargo}</h2>

                  <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-[#5A6570]">
                    <div>
                      <dt className="sr-only">Ubicación</dt>
                      <dd>📍 {offer.ubicacion}</dd>
                    </div>
                    <div>
                      <dt className="sr-only">Modalidad</dt>
                      <dd>💼 {offer.modalidad}</dd>
                    </div>
                    <div>
                      <dt className="sr-only">Vacantes</dt>
                      <dd>
                        👥 {offer.vacantes} {offer.vacantes === 1 ? 'vacante' : 'vacantes'}
                      </dd>
                    </div>
                  </dl>

                  <p className="mt-3 line-clamp-3 text-sm text-[#2E3E48]">{offer.funciones}</p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <Link
                    to={`/ofertas/${offer.id}`}
                    className="text-sm font-semibold text-[#2E3E48] underline-offset-4 hover:text-[#D94E1F] hover:underline"
                  >
                    Ver detalle de la oferta
                  </Link>
                  <Link
                    to={`${ROUTES.APPLY}?oferta=${encodeURIComponent(offer.id)}`}
                    className="ui-button-primary px-4 py-2 text-sm"
                  >
                    Postular
                  </Link>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>

      <footer className="landscape-footer">
        <img src="/paisaje.png" alt="" aria-hidden="true" className="block h-auto w-full" />
        <img src="/barra.png" alt="" aria-hidden="true" className="landscape-footer-bar" />
      </footer>
    </div>
  )
}
