import { useCallback, useEffect, useState } from 'react'
import { getPublicCatalog } from '@/services/catalogoService.js'
import { getExecutiveReport } from '@/services/reportesService.js'

const ESTADOS = ['Pendiente', 'En evaluación', 'Completada', 'Descartada']

function escapeCsvCell(value) {
  const raw = String(value ?? '')
  if (/[",\n;]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`
  }
  return raw
}

export default function ReportesEjecutivosPage() {
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [rubros, setRubros] = useState([])

  const [familia, setFamilia] = useState('')
  const [estado, setEstado] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    getPublicCatalog({ signal: controller.signal })
      .then((catalog) => {
        if (Array.isArray(catalog?.rubros)) {
          setRubros(catalog.rubros.map((r) => r.nombre))
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  const loadReport = useCallback(
    async (signal) => {
      setLoading(true)
      setError('')
      try {
        const data = await getExecutiveReport(
          { familia, estado, desde, hasta },
          { signal },
        )
        setReport(data)
      } catch (err) {
        if (err.name === 'AbortError') return
        setError(err.message || 'No fue posible obtener los indicadores ejecutivos.')
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [familia, estado, desde, hasta],
  )

  useEffect(() => {
    const controller = new AbortController()
    loadReport(controller.signal)
    return () => controller.abort()
  }, [loadReport])

  const handleExportCsv = () => {
    if (!report?.detalle) return

    const headers = [
      'Código Carpeta',
      'Candidato',
      'Cargo',
      'Familia / Rubro',
      'Origen',
      'Estado',
      'Analista Responsable',
      'Fecha Ingreso',
      'Días en Proceso',
      'Informe Psicolaboral',
      'Notas / Transcripción',
    ]

    const rows = report.detalle.map((item) => [
      item.codigoCarpeta,
      item.candidato,
      item.cargo,
      item.familiaCargo,
      item.origen,
      item.estado,
      item.responsable,
      item.fechaIngreso,
      item.diasProceso ?? 'En curso',
      item.tieneInforme ? 'Sí' : 'No',
      item.tieneNotas ? 'Sí' : 'No',
    ])

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map(escapeCsvCell).join(';'))
        .join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `resumen-ejecutivo-aquachile-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const clearFilters = () => {
    setFamilia('')
    setEstado('')
    setDesde('')
    setHasta('')
  }

  return (
    <div className="dashboard-content">
      <header className="page-heading">
        <div className="page-heading-card flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="eyebrow">INDICADORES Y CONTROL DE GESTIÓN · V5</p>
            <h1>Reportes, métricas y resumen ejecutivo</h1>
            <p className="mt-1 text-sm text-[#5A6570]">
              Consolidado de postulaciones, tiempos de resolución, avance por rubro y
              exportación ejecutiva.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!report || report.detalle.length === 0}
              onClick={handleExportCsv}
              className="ui-button-primary px-4 py-2 text-xs"
            >
              Exportar CSV / Excel
            </button>
            <button
              type="button"
              disabled={!report}
              onClick={() => window.print()}
              className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#2E3E48] hover:border-[#D94E1F] hover:text-[#D94E1F]"
            >
              Imprimir resumen ejecutivo
            </button>
          </div>
        </div>
      </header>

      {/* Filtros del reporte */}
      <section className="mb-6 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="rep-familia" className="field-label">
              Rubro / Familia de cargo
            </label>
            <select
              id="rep-familia"
              value={familia}
              onChange={(e) => setFamilia(e.target.value)}
              className="form-input"
            >
              <option value="">Todos los rubros</option>
              {rubros.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="rep-estado" className="field-label">
              Estado de postulación
            </label>
            <select
              id="rep-estado"
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
              className="form-input"
            >
              <option value="">Todos los estados</option>
              {ESTADOS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="rep-desde" className="field-label">
              Fecha ingreso desde
            </label>
            <input
              id="rep-desde"
              type="date"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
              className="form-input"
            />
          </div>

          <div>
            <label htmlFor="rep-hasta" className="field-label">
              Fecha ingreso hasta
            </label>
            <input
              id="rep-hasta"
              type="date"
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
              className="form-input"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={clearFilters}
              className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#2E3E48] hover:border-[#D94E1F] hover:text-[#D94E1F]"
            >
              Restablecer filtros
            </button>
          </div>
        </div>
      </section>

      {loading && (
        <div className="dashboard-notice">
          <p>Calculando métricas e indicadores ejecutivos…</p>
        </div>
      )}

      {!loading && error && (
        <div role="alert" className="dashboard-notice dashboard-error">
          <h2>Error al generar el reporte</h2>
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && report && (
        <div className="space-y-6">
          {/* KPIs principales */}
          <section
            aria-label="Indicadores clave de gestión"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <article className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Total postulaciones
              </p>
              <p className="mt-2 text-3xl font-bold text-[#0F172A]">
                {report.kpis.totalPostulaciones}
              </p>
              <p className="mt-1 text-xs text-[#5A6570]">
                {report.kpis.conOferta} en ofertas · {report.kpis.espontaneas} espontáneas
              </p>
            </article>

            <article className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Tasa de finalización
              </p>
              <p className="mt-2 text-3xl font-bold text-[#0F172A]">
                {report.kpis.tasaFinalizacionPct}%
              </p>
              <p className="mt-1 text-xs text-[#5A6570]">
                {report.kpis.completadas} completadas · {report.kpis.enEvaluacion} en evaluación
              </p>
            </article>

            <article className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Tiempo promedio resolución
              </p>
              <p className="mt-2 text-3xl font-bold text-[#0F172A]">
                {report.kpis.promedioDiasCierre} <span className="text-base font-medium">días</span>
              </p>
              <p className="mt-1 text-xs text-[#5A6570]">
                {report.kpis.conInformePsicolaboral} con informe psicolaboral cargado
              </p>
            </article>

            <article className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Ofertas y vacantes activas
              </p>
              <p className="mt-2 text-3xl font-bold text-[#0F172A]">
                {report.ofertas.publicadas}{' '}
                <span className="text-base font-medium text-[#5A6570]">
                  / {report.ofertas.total}
                </span>
              </p>
              <p className="mt-1 text-xs text-[#5A6570]">
                {report.ofertas.vacantesAbiertas} vacantes abiertas actualmente
              </p>
            </article>
          </section>

          {/* Distribución por rubro y por analista */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs lg:col-span-7">
              <h2 className="text-base font-semibold text-[#0F172A]">
                Resumen por rubro / familia de cargo
              </h2>
              {report.porFamilia.length === 0 ? (
                <p className="empty-state mt-3">No hay datos para los filtros seleccionados.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[#64748B]">
                        <th className="py-2 pr-3 font-semibold">Rubro / Familia</th>
                        <th className="px-2 py-2 text-right font-semibold">Total</th>
                        <th className="px-2 py-2 text-right font-semibold">Pendientes</th>
                        <th className="px-2 py-2 text-right font-semibold">En eval.</th>
                        <th className="px-2 py-2 text-right font-semibold">Completadas</th>
                        <th className="pl-2 py-2 text-right font-semibold">Descartadas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.porFamilia.map((row) => (
                        <tr key={row.familiaCargo}>
                          <td className="py-2.5 pr-3 font-semibold text-[#0F172A]">
                            {row.familiaCargo}
                          </td>
                          <td className="px-2 py-2.5 text-right font-bold">{row.total}</td>
                          <td className="px-2 py-2.5 text-right">{row.pendientes}</td>
                          <td className="px-2 py-2.5 text-right">{row.enEvaluacion}</td>
                          <td className="px-2 py-2.5 text-right text-emerald-700">
                            {row.completadas}
                          </td>
                          <td className="pl-2 py-2.5 text-right text-slate-500">
                            {row.descartadas}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs lg:col-span-5">
              <h2 className="text-base font-semibold text-[#0F172A]">
                Carga y avance por analista
              </h2>
              {report.porAnalista.length === 0 ? (
                <p className="empty-state mt-3">Sin asignaciones registradas.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[#64748B]">
                        <th className="py-2 pr-3 font-semibold">Analista</th>
                        <th className="px-2 py-2 text-right font-semibold">Asignadas</th>
                        <th className="px-2 py-2 text-right font-semibold">En eval.</th>
                        <th className="pl-2 py-2 text-right font-semibold">Completadas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.porAnalista.map((row) => (
                        <tr key={row.analista}>
                          <td className="py-2.5 pr-3 font-semibold text-[#0F172A]">
                            {row.analista}
                          </td>
                          <td className="px-2 py-2.5 text-right font-bold">
                            {row.totalAsignadas}
                          </td>
                          <td className="px-2 py-2.5 text-right">{row.enEvaluacion}</td>
                          <td className="pl-2 py-2.5 text-right text-emerald-700">
                            {row.completadas}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* Tabla de detalle ejecutivo exportable */}
          <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Detalle consolidado de procesos ({report.detalle.length})
            </h2>
            {report.detalle.length === 0 ? (
              <p className="empty-state mt-3">No existen registros con los filtros indicados.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[#64748B]">
                      <th className="py-2 pr-3 font-semibold">Código</th>
                      <th className="px-2 py-2 font-semibold">Candidato</th>
                      <th className="px-2 py-2 font-semibold">Cargo / Rubro</th>
                      <th className="px-2 py-2 font-semibold">Estado</th>
                      <th className="px-2 py-2 font-semibold">Responsable</th>
                      <th className="px-2 py-2 font-semibold">Ingreso</th>
                      <th className="pl-2 py-2 text-right font-semibold">Expediente</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.detalle.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-[#2E3E48]">
                          {item.codigoCarpeta}
                        </td>
                        <td className="px-2 py-2.5 font-semibold text-[#0F172A]">
                          {item.candidato}
                        </td>
                        <td className="px-2 py-2.5">
                          <span className="font-medium text-[#0F172A]">{item.cargo}</span>
                          <span className="block text-[11px] text-[#64748B]">
                            {item.familiaCargo} · {item.origen}
                          </span>
                        </td>
                        <td className="px-2 py-2.5 font-semibold">{item.estado}</td>
                        <td className="px-2 py-2.5">{item.responsable}</td>
                        <td className="px-2 py-2.5">{item.fechaIngreso}</td>
                        <td className="pl-2 py-2.5 text-right text-[11px] text-[#5A6570]">
                          {item.tieneInforme ? 'Informe ✓' : 'Sin informe'} ·{' '}
                          {item.tieneNotas ? 'Notas ✓' : 'Sin notas'}
                        </td>
                      </tr>
                    ))}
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
