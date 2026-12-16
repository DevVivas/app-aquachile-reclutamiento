const DAY_MS = 24 * 60 * 60 * 1000
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** Supabase puede devolver una relación como objeto o como lista de un elemento. */
export function firstRelated(value) {
  return Array.isArray(value) ? value[0] : value
}

const readText = (value) => (typeof value === 'string' ? value.trim() : '')

/** Aplica el alcance del rol y los filtros elegidos en la página de reportes. */
export function filterReportQuery(query, params = {}, scope = {}) {
  const desde = readText(params.desde)
  const hasta = readText(params.hasta)
  const equals = [
    ['responsable_id', scope.ownerId],
    ['familia_cargo', scope.jobFamily],
    ['familia_cargo', readText(params.familia)],
    ['estado', readText(params.estado)],
  ]

  let filtered = query
  for (const [column, value] of equals) {
    if (value) filtered = filtered.eq(column, value)
  }
  if (DATE_PATTERN.test(desde)) filtered = filtered.gte('created_at', `${desde}T00:00:00.000Z`)
  if (DATE_PATTERN.test(hasta)) filtered = filtered.lte('created_at', `${hasta}T23:59:59.999Z`)
  return filtered
}

function groupDocumentTypes(documentos) {
  const typesByRequest = new Map()
  for (const { solicitud_id: id, tipo } of documentos) {
    typesByRequest.set(id, [...(typesByRequest.get(id) ?? []), tipo])
  }
  return typesByRequest
}

function getProcessDays({ estado, created_at: createdAt, updated_at: updatedAt }) {
  const closed = estado === 'Completada' || estado === 'Descartada'
  if (!closed || !createdAt || !updatedAt) return null
  const elapsed = Math.max(0, new Date(updatedAt).getTime() - new Date(createdAt).getTime())
  return Math.max(1, Math.round(elapsed / DAY_MS))
}

function toDetail(solicitud, documentTypes) {
  return {
    id: solicitud.id,
    codigoCarpeta: firstRelated(solicitud.carpeta)?.codigo_unico ?? '—',
    candidato: firstRelated(solicitud.candidato)?.nombre ?? 'Postulante',
    cargo: solicitud.cargo,
    familiaCargo: solicitud.familia_cargo,
    origen: solicitud.oferta_id ? 'Oferta publicada' : 'Postulación espontánea',
    estado: solicitud.estado || 'Pendiente',
    responsable: firstRelated(solicitud.responsable)?.nombre || 'Sin asignar',
    fechaIngreso: solicitud.created_at.slice(0, 10),
    diasProceso: getProcessDays(solicitud),
    tieneInforme: documentTypes.includes('informe_psicolaboral'),
    tieneNotas: documentTypes.includes('notas_entrevista'),
  }
}

const count = (items, matches) => items.filter(matches).length
const countStatus = (items, estado) => count(items, (item) => item.estado === estado)

function groupBy(items, key) {
  const groups = new Map()
  for (const item of items) {
    const group = groups.get(item[key])
    if (group) group.push(item)
    else groups.set(item[key], [item])
  }
  return Array.from(groups)
}

function summarizeOffers(ofertas) {
  const published = ofertas.filter(({ estado }) => estado === 'Publicada')
  return {
    total: ofertas.length,
    publicadas: published.length,
    borradores: countStatus(ofertas, 'Borrador'),
    cerradas: countStatus(ofertas, 'Cerrada'),
    vacantesAbiertas: published.reduce((total, { vacantes }) => total + (Number(vacantes) || 0), 0),
  }
}

/** Arma el resumen ejecutivo a partir de las filas de la base. */
export function buildReport(solicitudes, ofertas, documentos) {
  const typesByRequest = groupDocumentTypes(documentos)
  const detalle = solicitudes.map((item) => toDetail(item, typesByRequest.get(item.id) ?? []))

  const total = detalle.length
  const completadas = countStatus(detalle, 'Completada')
  const conOferta = count(solicitudes, (item) => item.oferta_id)
  const closedDays = detalle.map((item) => item.diasProceso).filter((days) => days !== null)
  const daysTotal = closedDays.reduce((sum, days) => sum + days, 0)

  return {
    generadoEn: new Date().toISOString(),
    kpis: {
      totalPostulaciones: total,
      pendientes: countStatus(detalle, 'Pendiente'),
      enEvaluacion: countStatus(detalle, 'En evaluación'),
      completadas,
      descartadas: countStatus(detalle, 'Descartada'),
      tasaFinalizacionPct: total > 0 ? Math.round((completadas / total) * 100) : 0,
      promedioDiasCierre:
        closedDays.length > 0 ? Number((daysTotal / closedDays.length).toFixed(1)) : 0,
      conInformePsicolaboral: count(detalle, (item) => item.tieneInforme),
      conNotasEntrevista: count(detalle, (item) => item.tieneNotas),
      conOferta,
      espontaneas: total - conOferta,
    },
    ofertas: summarizeOffers(ofertas),
    porFamilia: groupBy(detalle, 'familiaCargo')
      .map(([familiaCargo, items]) => ({
        familiaCargo,
        total: items.length,
        pendientes: countStatus(items, 'Pendiente'),
        enEvaluacion: countStatus(items, 'En evaluación'),
        completadas: countStatus(items, 'Completada'),
        descartadas: countStatus(items, 'Descartada'),
      }))
      .sort((a, b) => b.total - a.total),
    porAnalista: groupBy(detalle, 'responsable')
      .map(([analista, items]) => ({
        analista,
        totalAsignadas: items.length,
        enEvaluacion: countStatus(items, 'En evaluación'),
        completadas: countStatus(items, 'Completada'),
      }))
      .sort((a, b) => b.totalAsignadas - a.totalAsignadas),
    detalle,
  }
}
