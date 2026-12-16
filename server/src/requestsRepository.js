import { config } from './config.js'
import { demoRepository } from './demo.js'
import { supabase } from './supabase.js'

const MAX_ROWS = 500

function applyScope(query, scope) {
  let scoped = query
  if (scope.ownerId) scoped = scoped.eq('responsable_id', scope.ownerId)
  if (scope.jobFamily) scoped = scoped.eq('familia_cargo', scope.jobFamily)
  return scoped
}

const supabaseRepository = {
  async listRequests(scope) {
    const query = supabase
      .from('solicitudes')
      .select(`
        id,candidato_id,oferta_id,responsable_id,cargo,familia_cargo,estado,created_at,
        responsable:profiles(nombre),
        carpeta:carpetas_postulacion(id,codigo_unico,nombre_carpeta)
      `)
    const { data, error } = await applyScope(query, scope)
      .order('created_at', { ascending: false })
      .limit(MAX_ROWS)

    if (error) throw error
    return data.map((solicitud) => {
      const carpeta = Array.isArray(solicitud.carpeta) ? solicitud.carpeta[0] : solicitud.carpeta
      return {
        id: solicitud.id,
        candidateId: solicitud.candidato_id,
        offerId: solicitud.oferta_id ?? null,
        folderCode: carpeta?.codigo_unico ?? null,
        folderName: carpeta?.nombre_carpeta ?? null,
        jobTitle: solicitud.cargo,
        jobFamily: solicitud.familia_cargo,
        ownerId: solicitud.responsable_id,
        owner: solicitud.responsable?.nombre ?? null,
        requestedAt: solicitud.created_at.slice(0, 10),
        status: solicitud.estado,
      }
    })
  },

  async listCandidates(scope) {
    if (!scope.ownerId && !scope.jobFamily) {
      const { data, error } = await supabase
        .from('candidatos')
        .select('id,nombre')
        .order('created_at', { ascending: false })
        .limit(MAX_ROWS)

      if (error) throw error
      return data.map(({ id, nombre }) => ({ id, name: nombre }))
    }

    // Con alcance limitado, solo los candidatos de las solicitudes que el usuario puede ver.
    const query = supabase.from('solicitudes').select('candidato:candidatos(id,nombre)')
    const { data, error } = await applyScope(query, scope)
      .order('created_at', { ascending: false })
      .limit(MAX_ROWS)

    if (error) throw error
    const names = new Map(data.map(({ candidato }) => [candidato.id, candidato.nombre]))
    return Array.from(names, ([id, name]) => ({ id, name }))
  },

  async canSeeRequest(id, scope) {
    const query = supabase.from('solicitudes').select('id').eq('id', id)
    const { data, error } = await applyScope(query, scope).maybeSingle()
    if (error) throw error
    return Boolean(data)
  },
}

export const requestsRepository = config.demoAccess ? demoRepository : supabaseRepository
