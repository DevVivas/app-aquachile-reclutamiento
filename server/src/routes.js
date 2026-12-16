import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { authRouter, requireAuth } from './auth.js'
import { config } from './config.js'
import { demoUnavailableRouter } from './demo.js'
import { HttpError } from './errors.js'
import { hasValidSignature } from './fileSignature.js'
import { getRequestScope, requirePermission } from './permissions.js'
import { createRateLimiter } from './rateLimit.js'
<<<<<<< HEAD
import { ALL_INTERNAL_ROLES, normalizeRole, requireRole, ROLES } from './rbac.js'
=======
import { requestsRepository } from './requestsRepository.js'
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
import { supabase } from './supabase.js'
import {
  validateCandidateName,
  validateCatalogCargoPayload,
  validateFolderTrackingCode,
  validateJobFamilyName,
  validateJobTitle,
  validateOfferPayload,
  validateOfferStatusChange,
  validateRubroPayload,
  validateSolicitudStatusTransition,
} from './validation.js'

const MAX_CV_BYTES = 10 * 1024 * 1024
const MAX_EXPEDIENTE_BYTES = 15 * 1024 * 1024
const SIGNED_URL_SECONDS = 60
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const ACCEPTED_CV_TYPES = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

const ACCEPTED_REPORT_TYPES = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

const ACCEPTED_NOTES_TYPES = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain',
}

const router = Router()
const uploadCv = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CV_BYTES, files: 1, fields: 5 },
})
const uploadExpediente = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_EXPEDIENTE_BYTES, files: 1, fields: 4 },
})
const uploadCatalogDoc = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_EXPEDIENTE_BYTES, files: 1, fields: 2 },
})
const submitLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 30,
  message: 'Demasiadas solicitudes desde esta red. Intenta nuevamente más tarde.',
})
const trackingLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 45,
  message: 'Demasiadas consultas de seguimiento. Intenta nuevamente en unos minutos.',
})

function assertUuid(value) {
  if (!UUID_PATTERN.test(value)) {
    throw new HttpError(400, 'El identificador no es válido.')
  }
}

function slugifySegment(value, fallback = 'postulante') {
  const clean = String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return clean || fallback
}

function sanitizedFilename(originalName, fallbackBase = 'curriculum') {
  const extension = path.extname(originalName).toLowerCase()
  const baseName = path.basename(originalName, path.extname(originalName))
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)

  return `${baseName || fallbackBase}${extension}`
}

function buildPrivateFolderMeta(requestId, candidateName) {
  const year = new Date().getUTCFullYear()
  const shortCode = requestId.replace(/-/g, '').slice(0, 8).toUpperCase()
  const uniqueCode = `AQ-${year}-${shortCode}`
  const candidateSlug = slugifySegment(candidateName, 'postulante')
  const folderName = `${candidateName} [${uniqueCode}]`
  const storagePrefix = `${uniqueCode}-${candidateSlug}`
  return { uniqueCode, folderName, storagePrefix }
}

function validateUploadedDocument(file, acceptedTypes, label, formatHelp) {
  if (!file) {
    throw new HttpError(400, `El archivo de ${label} es obligatorio.`)
  }

  const extension = path.extname(file.originalname).toLowerCase()
  if (!acceptedTypes[extension] || acceptedTypes[extension] !== file.mimetype) {
    throw new HttpError(400, `El archivo de ${label} debe estar en formato ${formatHelp}.`)
  }
  if (!hasValidSignature(extension, file.buffer)) {
    throw new HttpError(400, `El contenido del archivo de ${label} no coincide con un formato ${formatHelp} válido.`)
  }
}

async function assertJobFamilyExists(jobFamily, { requireActive = false } = {}) {
  let query = supabase
    .from('familias_cargo')
    .select('nombre,activa')
    .eq('nombre', jobFamily)

  if (requireActive) {
    query = query.eq('activa', true)
  }

  const { data, error } = await query.maybeSingle()

  if (error) throw error
  if (!data) {
    throw new HttpError(
      400,
      requireActive
        ? 'La familia o rubro de cargo no existe o está inactiva.'
        : 'La familia de cargo no es válida.',
    )
  }
}

async function removeStorageObject(bucket, objectPath) {
  try {
    const { error } = await supabase.storage.from(bucket).remove([objectPath])
    if (error) console.error('No fue posible eliminar un archivo huérfano.')
  } catch {
    console.error('No fue posible eliminar un archivo huérfano.')
  }
}

async function logRecruitmentNotification({
  solicitudId,
  tipoEvento,
  destinatarioEmail = null,
  destinatarioNombre = null,
  asunto,
  detalle,
  creadoPor = null,
}) {
  try {
    await supabase.from('notificaciones_postulacion').insert({
      solicitud_id: solicitudId,
      tipo_evento: tipoEvento,
      destinatario_email: destinatarioEmail,
      destinatario_nombre: destinatarioNombre,
      asunto,
      detalle,
      estado_envio: 'registrada',
      creado_por: creadoPor,
    })
  } catch {
    // Registro no bloqueante para mantener continuidad operativa
  }
}

function mapOffer(row) {
  return {
    id: row.id,
    cargo: row.cargo,
    familiaCargo: row.familia_cargo,
    ubicacion: row.ubicacion,
    modalidad: row.modalidad,
    fechaPublicacion: row.fecha_publicacion,
    fechaCierre: row.fecha_cierre,
    vacantes: row.vacantes,
    requisitos: row.requisitos,
    funciones: row.funciones,
    beneficios: row.beneficios,
    rangoSalarial: row.rango_salarial,
    estado: row.estado,
    motivoCierre: row.motivo_cierre ?? null,
    createdAt: row.created_at,
  }
}

function mapCatalogCargo(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    familiaCargo: row.familia_cargo,
    descripcionResumen: row.descripcion_resumen ?? '',
    activo: Boolean(row.activo),
    descripcionDoc: row.descripcion_doc_path
      ? {
          nombreArchivo: row.descripcion_doc_nombre || 'descripcion-cargo.pdf',
          mimeType: row.descripcion_doc_mime,
          sizeBytes: row.descripcion_doc_size,
        }
      : null,
    pautaDoc: row.pauta_doc_path
      ? {
          nombreArchivo: row.pauta_doc_nombre || 'pauta-entrevista.pdf',
          mimeType: row.pauta_doc_mime,
          sizeBytes: row.pauta_doc_size,
        }
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function maskCandidateName(fullName = '') {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'Postulante'
  if (parts.length === 1) return parts[0]
  return `${parts[0]} ${parts[1][0]?.toUpperCase() || ''}.`
}

function describeStageForCandidate(estado) {
  switch (estado) {
    case 'Pendiente':
      return 'Postulación recibida y en revisión inicial de antecedentes.'
    case 'En evaluación':
      return 'Tu perfil se encuentra en etapa de entrevistas y evaluación psicolaboral.'
    case 'Completada':
      return 'Proceso de evaluación finalizado. Nuestro equipo se pondrá en contacto con los resultados.'
    case 'Descartada':
      return 'El proceso de selección para esta vacante ha concluido para tu postulación.'
    default:
      return 'Postulación registrada en el sistema.'
  }
}

router.get('/health', (_request, response) => {
  response.status(200).json({ status: 'ok' })
})

<<<<<<< HEAD
// Público: catálogo activo de rubros/familias y cargos habilitados para postulación.
router.get('/catalogo/publico', async (_request, response, next) => {
  try {
    const [{ data: rubros, error: rubrosError }, { data: cargos, error: cargosError }] =
      await Promise.all([
        supabase
          .from('familias_cargo')
          .select('nombre,descripcion')
          .eq('activa', true)
          .order('nombre', { ascending: true }),
        supabase
          .from('catalogo_cargos')
          .select('id,nombre,familia_cargo')
          .eq('activo', true)
          .order('nombre', { ascending: true }),
      ])

    if (rubrosError) throw rubrosError
    if (cargosError) throw cargosError

    response.json({
      rubros: (rubros ?? []).map((r) => ({
        nombre: r.nombre,
        descripcion: r.descripcion ?? '',
      })),
      cargos: (cargos ?? []).map((c) => ({
        id: c.id,
        nombre: c.nombre,
        familiaCargo: c.familia_cargo,
      })),
    })
  } catch (error) {
    next(error)
  }
})

// Público: consulta de estado de avance de una postulación por código único (v4)
router.get('/postulaciones/seguimiento/:codigo', trackingLimiter, async (request, response, next) => {
  try {
    const codigo = validateFolderTrackingCode(decodeURIComponent(request.params.codigo))

    const { data: carpeta, error: folderError } = await supabase
      .from('carpetas_postulacion')
      .select('solicitud_id,codigo_unico,created_at')
      .eq('codigo_unico', codigo)
      .maybeSingle()

    if (folderError) throw folderError
    if (!carpeta) {
      throw new HttpError(404, 'No encontramos una postulación asociada a ese código de seguimiento.')
    }

    const { data: solicitud, error: reqError } = await supabase
      .from('solicitudes')
      .select(`
        id,
        cargo,
        familia_cargo,
        estado,
        created_at,
        candidato:candidatos(nombre),
        oferta:ofertas(id,cargo,ubicacion,modalidad)
      `)
      .eq('id', carpeta.solicitud_id)
      .maybeSingle()

    if (reqError) throw reqError
    if (!solicitud) {
      throw new HttpError(404, 'No encontramos el registro de la postulación consultada.')
    }

    const { data: historial, error: histError } = await supabase
      .from('historial_estados_solicitud')
      .select('id,estado_anterior,estado_nuevo,created_at')
      .eq('solicitud_id', solicitud.id)
      .order('created_at', { ascending: true })

    if (histError) throw histError

    const candidato = Array.isArray(solicitud.candidato) ? solicitud.candidato[0] : solicitud.candidato
    const oferta = Array.isArray(solicitud.oferta) ? solicitud.oferta[0] : solicitud.oferta

    response.json({
      codigoSeguimiento: carpeta.codigo_unico,
      postulante: maskCandidateName(candidato?.nombre),
      cargo: solicitud.cargo,
      familiaCargo: solicitud.familia_cargo,
      estadoActual: solicitud.estado,
      descripcionEstado: describeStageForCandidate(solicitud.estado),
      fechaPostulacion: solicitud.created_at,
      oferta: oferta
        ? {
            cargo: oferta.cargo,
            ubicacion: oferta.ubicacion,
            modalidad: oferta.modalidad,
          }
        : null,
      historial: (historial ?? []).map((item) => ({
        id: item.id,
        estado: item.estado_nuevo,
        descripcion: describeStageForCandidate(item.estado_nuevo),
        fecha: item.created_at,
      })),
    })
  } catch (error) {
    next(error)
  }
})

// Público: listado de ofertas publicadas (con búsqueda y filtros opcionales).
router.get('/ofertas', async (request, response, next) => {
  try {
    let query = supabase
      .from('ofertas')
      .select('*')
      .eq('estado', 'Publicada')
      .order('fecha_publicacion', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(200)

    const { q, familia, ubicacion, modalidad } = request.query
    if (typeof familia === 'string' && familia.trim()) {
      query = query.eq('familia_cargo', familia.trim())
    }
    if (typeof ubicacion === 'string' && ubicacion.trim()) {
      query = query.ilike('ubicacion', `%${ubicacion.trim().slice(0, 80)}%`)
    }
    if (typeof modalidad === 'string' && modalidad.trim()) {
      query = query.eq('modalidad', modalidad.trim())
    }
    if (typeof q === 'string' && q.trim()) {
      const term = q.trim().slice(0, 80).replace(/[,%()]/g, '')
      if (term) {
        query = query.or(`cargo.ilike.%${term}%,ubicacion.ilike.%${term}%,requisitos.ilike.%${term}%`)
      }
    }

    const { data, error } = await query
    if (error) throw error

    response.json((data ?? []).map(mapOffer))
  } catch (error) {
    next(error)
  }
})

// Público: detalle completo de una oferta publicada.
router.get('/ofertas/:id', async (request, response, next) => {
  try {
    assertUuid(request.params.id)

    const { data, error } = await supabase
      .from('ofertas')
      .select('*')
      .eq('id', request.params.id)
      .eq('estado', 'Publicada')
      .maybeSingle()

    if (error) throw error
    if (!data) {
      throw new HttpError(404, 'La oferta solicitada no existe o ya no está publicada.')
    }

    response.json(mapOffer(data))
  } catch (error) {
    next(error)
  }
})

// Público: formulario de solicitud (crea automáticamente carpeta privada con nombre y código único).
=======
if (config.demoAccess) router.use(demoUnavailableRouter)

// Público: formulario de solicitud (con límite de frecuencia por IP).
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
router.post(
  '/evaluaciones/iniciar',
  submitLimiter,
  uploadCv.single('cv'),
  async (request, response, next) => {
    let cvPath

    try {
      const body = request.body ?? {}
      const candidateName = validateCandidateName(body.candidateName)
      let jobFamily = validateJobFamilyName(body.jobFamily)
      let jobTitle = validateJobTitle(body.jobTitle)
      validateUploadedDocument(request.file, ACCEPTED_CV_TYPES, 'CV', 'PDF, DOC o DOCX')

      let ofertaId = null
      if (typeof body.ofertaId === 'string' && body.ofertaId.trim()) {
        assertUuid(body.ofertaId.trim())
        ofertaId = body.ofertaId.trim()

        const { data: oferta, error: offerError } = await supabase
          .from('ofertas')
          .select('id,cargo,familia_cargo,estado')
          .eq('id', ofertaId)
          .maybeSingle()

        if (offerError) throw offerError
        if (!oferta || oferta.estado !== 'Publicada') {
          throw new HttpError(400, 'La oferta asociada no está disponible para postulación.')
        }

        jobTitle = oferta.cargo
        jobFamily = oferta.familia_cargo
      } else {
        await assertJobFamilyExists(jobFamily, { requireActive: true })
      }

      const requestId = randomUUID()
      const folderMeta = buildPrivateFolderMeta(requestId, candidateName)
      const safeFileName = sanitizedFilename(request.file.originalname, 'curriculum')
      cvPath = `${folderMeta.storagePrefix}/${safeFileName}`

      const { error: uploadError } = await supabase.storage
        .from(config.cvBucket)
        .upload(cvPath, request.file.buffer, {
          contentType: request.file.mimetype,
          upsert: false,
        })
      if (uploadError) throw uploadError

      const { error: createError } = await supabase.rpc('crear_solicitud', {
        p_solicitud_id: requestId,
        p_nombre: candidateName,
        p_cargo: jobTitle,
        p_familia_cargo: jobFamily,
        p_cv_path: cvPath,
        p_cv_mime: request.file.mimetype,
        p_cv_size: request.file.size,
        p_oferta_id: ofertaId,
        p_codigo_carpeta: folderMeta.uniqueCode,
        p_nombre_carpeta: folderMeta.folderName,
        p_storage_prefix: folderMeta.storagePrefix,
        p_cv_nombre_archivo: safeFileName,
      })
      if (createError) throw createError

      response.status(201).json({
        id: requestId,
        folderCode: folderMeta.uniqueCode,
        folderName: folderMeta.folderName,
      })
    } catch (error) {
      if (cvPath) await removeStorageObject(config.cvBucket, cvPath)
      next(error)
    }
  },
)

router.use('/auth', authRouter)

<<<<<<< HEAD
// Desde aquí, todo requiere sesión y un perfil interno autorizado.
=======
// Desde aquí, todo requiere sesión y un perfil autorizado. Los permisos por rol viven en permissions.js.
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
router.use(requireAuth)
router.use(requireRole(...ALL_INTERNAL_ROLES))

// ───────────────────────────────────────────────────────────────────────────
// Gestión de Equipo, Roles RBAC y Trazabilidad de Notificaciones (v6)
// ───────────────────────────────────────────────────────────────────────────
router.get('/admin/equipo', async (_request, response, next) => {
  try {
    const [{ data: profilesData, error: profError }, { data: notifData, error: notifError }] =
      await Promise.all([
        supabase
          .from('profiles')
          .select('id,nombre,email,rol,area,activo,created_at,updated_at')
          .order('nombre', { ascending: true }),
        supabase
          .from('notificaciones_postulacion')
          .select(
            'id,solicitud_id,tipo_evento,destinatario_email,destinatario_nombre,asunto,detalle,estado_envio,created_at',
          )
          .order('created_at', { ascending: false })
          .limit(25),
      ])

    if (profError) throw profError
    if (notifError) throw notifError

    response.json({
      miembros: (profilesData ?? []).map((p) => ({
        id: p.id,
        nombre: p.nombre,
        email: p.email,
        rol: normalizeRole(p.rol),
        area: p.area || 'Selección y Desarrollo',
        activo: p.activo !== false,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
      })),
      notificacionesRecientes: (notifData ?? []).map((n) => ({
        id: n.id,
        solicitudId: n.solicitud_id,
        tipoEvento: n.tipo_evento,
        destinatarioEmail: n.destinatario_email,
        destinatarioNombre: n.destinatario_nombre,
        asunto: n.asunto,
        detalle: n.detalle,
        estadoEnvio: n.estado_envio,
        createdAt: n.created_at,
      })),
    })
  } catch (error) {
    next(error)
  }
})

router.patch('/admin/equipo/:id', requireRole(ROLES.ADMIN), async (request, response, next) => {
  try {
    assertUuid(request.params.id)
    const body = request.body ?? {}
    const rawRol = typeof body.rol === 'string' ? body.rol.trim().toLowerCase() : ''

    if (!ALL_INTERNAL_ROLES.includes(rawRol)) {
      throw new HttpError(
        400,
        'El rol debe ser admin, analista, evaluador o jefatura.',
      )
    }

    const activo = typeof body.activo === 'boolean' ? body.activo : true
    const area =
      typeof body.area === 'string' && body.area.trim()
        ? body.area.trim().slice(0, 100)
        : 'Selección y Desarrollo'

    if (request.params.id === request.user.id && (!activo || rawRol !== ROLES.ADMIN)) {
      throw new HttpError(
        400,
        'No puedes desactivar tu propia cuenta ni degradar tu propio rol de administrador.',
      )
    }

    const { data: updated, error } = await supabase
      .from('profiles')
      .update({
        rol: rawRol,
        area,
        activo,
        updated_at: new Date().toISOString(),
      })
      .eq('id', request.params.id)
      .select('id,nombre,email,rol,area,activo,created_at,updated_at')
      .maybeSingle()

    if (error) throw error
    if (!updated) {
      throw new HttpError(404, 'No se encontró el perfil del colaborador indicado.')
    }

    response.json({
      id: updated.id,
      nombre: updated.nombre,
      email: updated.email,
      rol: normalizeRole(updated.rol),
      area: updated.area,
      activo: Boolean(updated.activo),
      createdAt: updated.created_at,
      updatedAt: updated.updated_at,
    })
  } catch (error) {
    next(error)
  }
})

// Asignar o reasignar analista / evaluador responsable a una solicitud (v6)
router.patch(
  '/solicitudes/:id/asignar',
  requireRole(ROLES.ADMIN, ROLES.ANALISTA),
  async (request, response, next) => {
    try {
      assertUuid(request.params.id)
      const responsableId =
        typeof request.body?.responsableId === 'string' && request.body.responsableId.trim()
          ? request.body.responsableId.trim()
          : null

      if (responsableId) {
        assertUuid(responsableId)
      }

      const { data: solicitud, error: solError } = await supabase
        .from('solicitudes')
        .select('id,cargo,estado,responsable_id,candidato:candidatos(nombre)')
        .eq('id', request.params.id)
        .maybeSingle()

      if (solError) throw solError
      if (!solicitud) {
        throw new HttpError(404, 'No se encontró la solicitud indicada.')
      }

      let targetProfile = null
      if (responsableId) {
        const { data: prof, error: profError } = await supabase
          .from('profiles')
          .select('id,nombre,email,rol,activo')
          .eq('id', responsableId)
          .maybeSingle()

        if (profError) throw profError
        if (!prof || prof.activo === false) {
          throw new HttpError(400, 'El responsable seleccionado no existe o está inactivo.')
        }
        targetProfile = prof
      }

      const { data: updated, error: updError } = await supabase
        .from('solicitudes')
        .update({
          responsable_id: responsableId,
          updated_at: new Date().toISOString(),
        })
        .eq('id', request.params.id)
        .select('id,estado,responsable_id,responsable:profiles(id,nombre,email,rol)')
        .single()

      if (updError) throw updError

      const candidato = Array.isArray(solicitud.candidato)
        ? solicitud.candidato[0]
        : solicitud.candidato
      const comentarioHistorial = targetProfile
        ? `Responsable asignado: ${targetProfile.nombre} (${normalizeRole(targetProfile.rol)}).`
        : 'Asignación de responsable liberada.'

      await supabase.from('historial_estados_solicitud').insert({
        solicitud_id: request.params.id,
        estado_anterior: solicitud.estado,
        estado_nuevo: solicitud.estado,
        comentario: comentarioHistorial,
        cambiado_por: request.user.id,
      })

      if (targetProfile) {
        await logRecruitmentNotification({
          solicitudId: request.params.id,
          tipoEvento: 'asignacion_responsable',
          destinatarioEmail: targetProfile.email,
          destinatarioNombre: targetProfile.nombre,
          asunto: `Nueva asignación: ${solicitud.cargo} (${candidato?.nombre ?? 'Postulante'})`,
          detalle: comentarioHistorial,
          creadoPor: request.user.id,
        })
      }

      const respObj = Array.isArray(updated.responsable)
        ? updated.responsable[0]
        : updated.responsable

      response.json({
        id: updated.id,
        ownerId: updated.responsable_id ?? null,
        owner: respObj?.nombre ?? null,
      })
    } catch (error) {
      next(error)
    }
  },
)

// ───────────────────────────────────────────────────────────────────────────
// Reportes, métricas y resumen ejecutivo consolidado (v5)
// ───────────────────────────────────────────────────────────────────────────
router.get('/admin/reportes/resumen', async (request, response, next) => {
  try {
    const familiaFilter =
      typeof request.query?.familia === 'string' ? request.query.familia.trim() : ''
    const estadoFilter =
      typeof request.query?.estado === 'string' ? request.query.estado.trim() : ''
    const desdeFilter =
      typeof request.query?.desde === 'string' ? request.query.desde.trim() : ''
    const hastaFilter =
      typeof request.query?.hasta === 'string' ? request.query.hasta.trim() : ''

    let solicitudesQuery = supabase
      .from('solicitudes')
      .select(`
        id,
        cargo,
        familia_cargo,
        estado,
        oferta_id,
        created_at,
        updated_at,
        responsable:profiles(nombre),
        candidato:candidatos(nombre),
        carpeta:carpetas_postulacion(codigo_unico)
      `)
      .order('created_at', { ascending: false })
      .limit(1000)

    if (familiaFilter) {
      solicitudesQuery = solicitudesQuery.eq('familia_cargo', familiaFilter)
    }
    if (estadoFilter) {
      solicitudesQuery = solicitudesQuery.eq('estado', estadoFilter)
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(desdeFilter)) {
      solicitudesQuery = solicitudesQuery.gte('created_at', `${desdeFilter}T00:00:00.000Z`)
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(hastaFilter)) {
      solicitudesQuery = solicitudesQuery.lte('created_at', `${hastaFilter}T23:59:59.999Z`)
    }

    const [
      { data: solicitudesData, error: solError },
      { data: ofertasData, error: offError },
      { data: docsData, error: docsError },
    ] = await Promise.all([
      solicitudesQuery,
      supabase
        .from('ofertas')
        .select('id,cargo,familia_cargo,estado,vacantes,ubicacion,modalidad,fecha_publicacion')
        .order('created_at', { ascending: false }),
      supabase.from('documentos').select('solicitud_id,tipo'),
    ])

    if (solError) throw solError
    if (offError) throw offError
    if (docsError) throw docsError

    const solicitudes = solicitudesData ?? []
    const ofertas = ofertasData ?? []
    const docs = docsData ?? []

    const docsBySolicitud = new Map()
    for (const d of docs) {
      const list = docsBySolicitud.get(d.solicitud_id) ?? []
      list.push(d.tipo)
      docsBySolicitud.set(d.solicitud_id, list)
    }

    const estadosConteo = {
      Pendiente: 0,
      'En evaluación': 0,
      Completada: 0,
      Descartada: 0,
    }

    let conOferta = 0
    let espontaneas = 0
    let diasCierreSum = 0
    let cerradasConTiempo = 0
    let conInformePsico = 0
    let conNotasEntrevista = 0

    const familiaMap = new Map()
    const analistaMap = new Map()

    const detalle = solicitudes.map((s) => {
      const estado = s.estado || 'Pendiente'
      if (Object.prototype.hasOwnProperty.call(estadosConteo, estado)) {
        estadosConteo[estado] += 1
      }

      if (s.oferta_id) conOferta += 1
      else espontaneas += 1

      const docTypes = docsBySolicitud.get(s.id) ?? []
      const hasReport = docTypes.includes('informe_psicolaboral')
      const hasNotes = docTypes.includes('notas_entrevista')
      if (hasReport) conInformePsico += 1
      if (hasNotes) conNotasEntrevista += 1

      let diasProceso = null
      if ((estado === 'Completada' || estado === 'Descartada') && s.created_at && s.updated_at) {
        const diffMs = Math.max(0, new Date(s.updated_at).getTime() - new Date(s.created_at).getTime())
        diasProceso = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)))
        diasCierreSum += diasProceso
        cerradasConTiempo += 1
      }

      const famEntry = familiaMap.get(s.familia_cargo) ?? {
        familiaCargo: s.familia_cargo,
        total: 0,
        pendientes: 0,
        enEvaluacion: 0,
        completadas: 0,
        descartadas: 0,
      }
      famEntry.total += 1
      if (estado === 'Pendiente') famEntry.pendientes += 1
      if (estado === 'En evaluación') famEntry.enEvaluacion += 1
      if (estado === 'Completada') famEntry.completadas += 1
      if (estado === 'Descartada') famEntry.descartadas += 1
      familiaMap.set(s.familia_cargo, famEntry)

      const responsable = Array.isArray(s.responsable) ? s.responsable[0] : s.responsable
      const analistaNombre = responsable?.nombre || 'Sin asignar'
      const analistaEntry = analistaMap.get(analistaNombre) ?? {
        analista: analistaNombre,
        totalAsignadas: 0,
        enEvaluacion: 0,
        completadas: 0,
      }
      analistaEntry.totalAsignadas += 1
      if (estado === 'En evaluación') analistaEntry.enEvaluacion += 1
      if (estado === 'Completada') analistaEntry.completadas += 1
      analistaMap.set(analistaNombre, analistaEntry)

      const candidato = Array.isArray(s.candidato) ? s.candidato[0] : s.candidato
      const carpeta = Array.isArray(s.carpeta) ? s.carpeta[0] : s.carpeta

      return {
        id: s.id,
        codigoCarpeta: carpeta?.codigo_unico ?? '—',
        candidato: candidato?.nombre ?? 'Postulante',
        cargo: s.cargo,
        familiaCargo: s.familia_cargo,
        origen: s.oferta_id ? 'Oferta publicada' : 'Postulación espontánea',
        estado,
        responsable: analistaNombre,
        fechaIngreso: s.created_at.slice(0, 10),
        diasProceso,
        tieneInforme: hasReport,
        tieneNotas: hasNotes,
      }
    })

    const totalPostulaciones = solicitudes.length
    const tasaFinalizacion =
      totalPostulaciones > 0
        ? Math.round((estadosConteo.Completada / totalPostulaciones) * 100)
        : 0
    const promedioDiasCierre =
      cerradasConTiempo > 0 ? Number((diasCierreSum / cerradasConTiempo).toFixed(1)) : 0

    const ofertasResumen = {
      total: ofertas.length,
      publicadas: ofertas.filter((o) => o.estado === 'Publicada').length,
      borradores: ofertas.filter((o) => o.estado === 'Borrador').length,
      cerradas: ofertas.filter((o) => o.estado === 'Cerrada').length,
      vacantesAbiertas: ofertas
        .filter((o) => o.estado === 'Publicada')
        .reduce((acc, o) => acc + (Number(o.vacantes) || 0), 0),
    }

    response.json({
      generadoEn: new Date().toISOString(),
      kpis: {
        totalPostulaciones,
        pendientes: estadosConteo.Pendiente,
        enEvaluacion: estadosConteo['En evaluación'],
        completadas: estadosConteo.Completada,
        descartadas: estadosConteo.Descartada,
        tasaFinalizacionPct: tasaFinalizacion,
        promedioDiasCierre,
        conInformePsicolaboral: conInformePsico,
        conNotasEntrevista: conNotasEntrevista,
        conOferta,
        espontaneas,
      },
      ofertas: ofertasResumen,
      porFamilia: Array.from(familiaMap.values()).sort((a, b) => b.total - a.total),
      porAnalista: Array.from(analistaMap.values()).sort(
        (a, b) => b.totalAsignadas - a.totalAsignadas,
      ),
      detalle,
    })
  } catch (error) {
    next(error)
  }
})

// ───────────────────────────────────────────────────────────────────────────
// Gestión administrativa de Rubros / Familias de cargo (v3)
// ───────────────────────────────────────────────────────────────────────────
router.get('/admin/rubros', async (_request, response, next) => {
  try {
    const { data, error } = await supabase
      .from('familias_cargo')
      .select('nombre,descripcion,activa,created_at,updated_at')
      .order('nombre', { ascending: true })

    if (error) throw error
    response.json(
      (data ?? []).map((row) => ({
        nombre: row.nombre,
        descripcion: row.descripcion ?? '',
        activa: Boolean(row.activa),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    )
  } catch (error) {
    next(error)
  }
})

router.post(
  '/admin/rubros',
  requireRole(ROLES.ADMIN, ROLES.ANALISTA),
  async (request, response, next) => {
    try {
      const payload = validateRubroPayload(request.body ?? {})

      const { data: existing, error: checkError } = await supabase
        .from('familias_cargo')
        .select('nombre')
        .ilike('nombre', payload.nombre)
        .maybeSingle()

      if (checkError) throw checkError
      if (existing) {
        throw new HttpError(409, `Ya existe un rubro registrado con el nombre "${existing.nombre}".`)
      }

      const { data, error } = await supabase
        .from('familias_cargo')
        .insert(payload)
        .select('nombre,descripcion,activa,created_at,updated_at')
        .single()

      if (error) throw error
      response.status(201).json({
        nombre: data.nombre,
        descripcion: data.descripcion ?? '',
        activa: Boolean(data.activa),
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      })
    } catch (error) {
      next(error)
    }
  },
)

router.put(
  '/admin/rubros/:nombre',
  requireRole(ROLES.ADMIN, ROLES.ANALISTA),
  async (request, response, next) => {
    try {
      const currentName = validateJobFamilyName(decodeURIComponent(request.params.nombre))
      const payload = validateRubroPayload(request.body ?? {})

      const { data: existing, error: checkError } = await supabase
        .from('familias_cargo')
        .select('nombre')
        .eq('nombre', currentName)
        .maybeSingle()

      if (checkError) throw checkError
      if (!existing) {
        throw new HttpError(404, 'No se encontró el rubro especificado.')
      }

      if (currentName !== payload.nombre) {
        const { data: conflict } = await supabase
          .from('familias_cargo')
          .select('nombre')
          .ilike('nombre', payload.nombre)
          .maybeSingle()

        if (conflict) {
          throw new HttpError(409, `Ya existe otro rubro con el nombre "${conflict.nombre}".`)
        }
      }

      const { data, error } = await supabase
        .from('familias_cargo')
        .update({
          nombre: payload.nombre,
          descripcion: payload.descripcion,
          activa: payload.activa,
          updated_at: new Date().toISOString(),
        })
        .eq('nombre', currentName)
        .select('nombre,descripcion,activa,created_at,updated_at')
        .single()

      if (error) throw error
      response.json({
        nombre: data.nombre,
        descripcion: data.descripcion ?? '',
        activa: Boolean(data.activa),
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      })
    } catch (error) {
      next(error)
    }
  },
)

// ───────────────────────────────────────────────────────────────────────────
// Gestión administrativa de Catálogo de Cargos y Documentación asociada (v3)
// ───────────────────────────────────────────────────────────────────────────
router.get('/admin/catalogo-cargos', async (_request, response, next) => {
  try {
    const { data, error } = await supabase
      .from('catalogo_cargos')
      .select('*')
      .order('familia_cargo', { ascending: true })
      .order('nombre', { ascending: true })

    if (error) throw error
    response.json((data ?? []).map(mapCatalogCargo))
  } catch (error) {
    next(error)
  }
})

router.post(
  '/admin/catalogo-cargos',
  requireRole(ROLES.ADMIN, ROLES.ANALISTA),
  async (request, response, next) => {
    try {
      const payload = validateCatalogCargoPayload(request.body ?? {})
      await assertJobFamilyExists(payload.familia_cargo)

      const { data: duplicate } = await supabase
        .from('catalogo_cargos')
        .select('id')
        .ilike('nombre', payload.nombre)
        .maybeSingle()

      if (duplicate) {
        throw new HttpError(409, `Ya existe un cargo registrado con el nombre "${payload.nombre}".`)
      }

      const { data, error } = await supabase
        .from('catalogo_cargos')
        .insert({
          ...payload,
          creado_por: request.user.id,
        })
        .select('*')
        .single()

      if (error) throw error
      response.status(201).json(mapCatalogCargo(data))
    } catch (error) {
      next(error)
    }
  },
)

router.put(
  '/admin/catalogo-cargos/:id',
  requireRole(ROLES.ADMIN, ROLES.ANALISTA),
  async (request, response, next) => {
    try {
      assertUuid(request.params.id)
      const payload = validateCatalogCargoPayload(request.body ?? {})
      await assertJobFamilyExists(payload.familia_cargo)

      const { data: duplicate } = await supabase
        .from('catalogo_cargos')
        .select('id')
        .ilike('nombre', payload.nombre)
        .neq('id', request.params.id)
        .maybeSingle()

      if (duplicate) {
        throw new HttpError(409, `Ya existe otro cargo registrado con el nombre "${payload.nombre}".`)
      }

      const { data, error } = await supabase
        .from('catalogo_cargos')
        .update({
          ...payload,
          updated_at: new Date().toISOString(),
        })
        .eq('id', request.params.id)
        .select('*')
        .maybeSingle()

      if (error) throw error
      if (!data) {
        throw new HttpError(404, 'No se encontró el cargo indicado en el catálogo.')
      }

      response.json(mapCatalogCargo(data))
    } catch (error) {
      next(error)
    }
  },
)

router.post(
  '/admin/catalogo-cargos/:id/documentos',
  requireRole(ROLES.ADMIN, ROLES.ANALISTA),
  uploadCatalogDoc.single('archivo'),
  async (request, response, next) => {
    let storagePath
    try {
      assertUuid(request.params.id)
      const tipoDoc = typeof request.body?.tipoDocumento === 'string'
        ? request.body.tipoDocumento.trim()
        : ''

      if (tipoDoc !== 'descripcion_cargo' && tipoDoc !== 'pauta_entrevista') {
        throw new HttpError(
          400,
          'El tipo de documento debe ser descripcion_cargo o pauta_entrevista.',
        )
      }

      validateUploadedDocument(
        request.file,
        ACCEPTED_REPORT_TYPES,
        tipoDoc === 'descripcion_cargo' ? 'descripción de cargo' : 'pauta de entrevista',
        'PDF, DOC o DOCX',
      )

      const { data: currentCargo, error: fetchError } = await supabase
        .from('catalogo_cargos')
        .select('*')
        .eq('id', request.params.id)
        .maybeSingle()

      if (fetchError) throw fetchError
      if (!currentCargo) {
        throw new HttpError(404, 'No se encontró el cargo indicado en el catálogo.')
      }

      const safeFileName = sanitizedFilename(request.file.originalname, tipoDoc)
      storagePath = `${request.params.id}/${tipoDoc}-${Date.now()}-${safeFileName}`

      const { error: uploadError } = await supabase.storage
        .from(config.catalogBucket)
        .upload(storagePath, request.file.buffer, {
          contentType: request.file.mimetype,
          upsert: false,
        })
      if (uploadError) throw uploadError

      const previousPath =
        tipoDoc === 'descripcion_cargo'
          ? currentCargo.descripcion_doc_path
          : currentCargo.pauta_doc_path

      const patch =
        tipoDoc === 'descripcion_cargo'
          ? {
              descripcion_doc_path: storagePath,
              descripcion_doc_nombre: safeFileName,
              descripcion_doc_mime: request.file.mimetype,
              descripcion_doc_size: request.file.size,
              updated_at: new Date().toISOString(),
            }
          : {
              pauta_doc_path: storagePath,
              pauta_doc_nombre: safeFileName,
              pauta_doc_mime: request.file.mimetype,
              pauta_doc_size: request.file.size,
              updated_at: new Date().toISOString(),
            }

      const { data: updated, error: updateError } = await supabase
        .from('catalogo_cargos')
        .update(patch)
        .eq('id', request.params.id)
        .select('*')
        .single()

      if (updateError) throw updateError

      if (previousPath) {
        await removeStorageObject(config.catalogBucket, previousPath)
      }

      response.json(mapCatalogCargo(updated))
    } catch (error) {
      if (storagePath) await removeStorageObject(config.catalogBucket, storagePath)
      next(error)
    }
  },
)

router.get('/admin/catalogo-cargos/:id/documentos/:tipo/descarga', async (request, response, next) => {
  try {
    assertUuid(request.params.id)
    const tipoDoc = request.params.tipo
    if (tipoDoc !== 'descripcion_cargo' && tipoDoc !== 'pauta_entrevista') {
      throw new HttpError(400, 'Tipo de documento no válido.')
    }

    const { data: cargo, error } = await supabase
      .from('catalogo_cargos')
      .select(
        'descripcion_doc_path,descripcion_doc_nombre,pauta_doc_path,pauta_doc_nombre',
      )
      .eq('id', request.params.id)
      .maybeSingle()

    if (error) throw error
    if (!cargo) {
      throw new HttpError(404, 'No se encontró el cargo indicado.')
    }

    const objectPath =
      tipoDoc === 'descripcion_cargo' ? cargo.descripcion_doc_path : cargo.pauta_doc_path
    const fileName =
      tipoDoc === 'descripcion_cargo' ? cargo.descripcion_doc_nombre : cargo.pauta_doc_nombre

    if (!objectPath) {
      throw new HttpError(404, 'Este cargo aún no tiene ese documento adjunto.')
    }

    const { data: signed, error: signError } = await supabase.storage
      .from(config.catalogBucket)
      .createSignedUrl(objectPath, SIGNED_URL_SECONDS, {
        download: fileName || true,
      })

    if (signError) throw signError
    response.json({
      signedUrl: signed.signedUrl,
      expiresInSeconds: SIGNED_URL_SECONDS,
      fileName: fileName || 'documento',
    })
  } catch (error) {
    next(error)
  }
})

// Gestión interna de ofertas (personal autorizado)
router.get('/admin/ofertas', async (_request, response, next) => {
  try {
    const { data, error } = await supabase
      .from('ofertas')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(300)

    if (error) throw error
    response.json((data ?? []).map(mapOffer))
  } catch (error) {
    next(error)
  }
})

router.post(
  '/admin/ofertas',
  requireRole(ROLES.ADMIN, ROLES.ANALISTA),
  async (request, response, next) => {
    try {
      const payload = validateOfferPayload(request.body ?? {})
      await assertJobFamilyExists(payload.familia_cargo, { requireActive: true })

      const { data, error } = await supabase
        .from('ofertas')
        .insert({
          ...payload,
          creado_por: request.user.id,
        })
        .select('*')
        .single()

      if (error) throw error
      response.status(201).json(mapOffer(data))
    } catch (error) {
      next(error)
    }
  },
)

router.put(
  '/admin/ofertas/:id',
  requireRole(ROLES.ADMIN, ROLES.ANALISTA),
  async (request, response, next) => {
    try {
      assertUuid(request.params.id)
      const payload = validateOfferPayload(request.body ?? {})
      await assertJobFamilyExists(payload.familia_cargo)

      const { data, error } = await supabase
        .from('ofertas')
        .update({
          ...payload,
          updated_at: new Date().toISOString(),
        })
        .eq('id', request.params.id)
        .select('*')
        .maybeSingle()

      if (error) throw error
      if (!data) {
        throw new HttpError(404, 'No se encontró la oferta solicitada.')
      }

      response.json(mapOffer(data))
    } catch (error) {
      next(error)
    }
  },
)

router.patch(
  '/admin/ofertas/:id/estado',
  requireRole(ROLES.ADMIN, ROLES.ANALISTA),
  async (request, response, next) => {
    try {
      assertUuid(request.params.id)
      const { estado, motivo_cierre } = validateOfferStatusChange(request.body ?? {})

      const { data, error } = await supabase
        .from('ofertas')
        .update({
          estado,
          motivo_cierre,
          updated_at: new Date().toISOString(),
        })
        .eq('id', request.params.id)
        .select('*')
        .maybeSingle()

      if (error) throw error
      if (!data) {
        throw new HttpError(404, 'No se encontró la oferta solicitada.')
      }

      response.json(mapOffer(data))
    } catch (error) {
      next(error)
    }
  },
)

router.get('/solicitudes', requirePermission('solicitudes:ver'), async (request, response, next) => {
  try {
<<<<<<< HEAD
    const { data, error } = await supabase
      .from('solicitudes')
      .select(`
        id,
        candidato_id,
        oferta_id,
        responsable_id,
        cargo,
        familia_cargo,
        estado,
        created_at,
        responsable:profiles(nombre),
        carpeta:carpetas_postulacion(id,codigo_unico,nombre_carpeta)
      `)
      .order('created_at', { ascending: false })
      .limit(500)

    if (error) throw error

    response.json(data.map((solicitud) => {
      const carpeta = Array.isArray(solicitud.carpeta) ? solicitud.carpeta[0] : solicitud.carpeta
      return {
        id: solicitud.id,
        candidateId: solicitud.candidato_id,
        offerId: solicitud.oferta_id ?? null,
        ownerId: solicitud.responsable_id ?? null,
        folderCode: carpeta?.codigo_unico ?? null,
        folderName: carpeta?.nombre_carpeta ?? null,
        jobTitle: solicitud.cargo,
        jobFamily: solicitud.familia_cargo,
        owner: solicitud.responsable?.nombre ?? null,
        requestedAt: solicitud.created_at.slice(0, 10),
        status: solicitud.estado,
      }
    }))
=======
    response.json(await requestsRepository.listRequests(getRequestScope(request.user)))
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
  } catch (error) {
    next(error)
  }
})

<<<<<<< HEAD
// Actualizar etapa/estado de avance de una postulación y registrar historial auditable (v4 + v6 notificación)
router.patch(
  '/solicitudes/:id/estado',
  requireRole(ROLES.ADMIN, ROLES.ANALISTA, ROLES.EVALUADOR),
  async (request, response, next) => {
    try {
      assertUuid(request.params.id)
      const { estado, comentario } = validateSolicitudStatusTransition(request.body ?? {})

      const { data: current, error: fetchError } = await supabase
        .from('solicitudes')
        .select('id,cargo,estado,responsable_id,candidato:candidatos(nombre)')
        .eq('id', request.params.id)
        .maybeSingle()

      if (fetchError) throw fetchError
      if (!current) {
        throw new HttpError(404, 'No se encontró la solicitud indicada.')
      }

      if (current.estado === estado && !comentario) {
        throw new HttpError(
          400,
          `La postulación ya se encuentra en estado "${estado}". Agrega una observación si deseas registrar una nota de avance.`,
        )
      }

      const updateFields = {
        estado,
        updated_at: new Date().toISOString(),
      }
      if (!current.responsable_id && estado !== 'Pendiente') {
        updateFields.responsable_id = request.user.id
      }

      const { data: updated, error: updateError } = await supabase
        .from('solicitudes')
        .update(updateFields)
        .eq('id', request.params.id)
        .select('id,estado,responsable:profiles(nombre)')
        .single()

      if (updateError) throw updateError

      const { data: historyRow, error: histInsertError } = await supabase
        .from('historial_estados_solicitud')
        .insert({
          solicitud_id: request.params.id,
          estado_anterior: current.estado,
          estado_nuevo: estado,
          comentario,
          cambiado_por: request.user.id,
        })
        .select('id,estado_anterior,estado_nuevo,comentario,created_at,autor:profiles(nombre)')
        .single()

      if (histInsertError) throw histInsertError

      const candidato = Array.isArray(current.candidato)
        ? current.candidato[0]
        : current.candidato
      await logRecruitmentNotification({
        solicitudId: request.params.id,
        tipoEvento: 'cambio_estado',
        destinatarioNombre: candidato?.nombre ?? 'Postulante',
        asunto: `Actualización de etapa (${estado}) · ${current.cargo}`,
        detalle: `Etapa cambiada de "${current.estado}" a "${estado}". ${comentario || ''}`.trim(),
        creadoPor: request.user.id,
      })

      const autor = Array.isArray(historyRow.autor) ? historyRow.autor[0] : historyRow.autor

      response.json({
        id: updated.id,
        status: updated.estado,
        owner: updated.responsable?.nombre ?? null,
        registroHistorial: {
          id: historyRow.id,
          estadoAnterior: historyRow.estado_anterior,
          estadoNuevo: historyRow.estado_nuevo,
          comentario: historyRow.comentario,
          cambiadoPor: autor?.nombre ?? request.user.name ?? request.user.email ?? 'Equipo RH',
          createdAt: historyRow.created_at,
        },
      })
    } catch (error) {
      next(error)
    }
  },
)

router.get('/candidatos', async (_request, response, next) => {
=======
router.get('/candidatos', requirePermission('solicitudes:ver'), async (request, response, next) => {
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
  try {
    response.json(await requestsRepository.listCandidates(getRequestScope(request.user)))
  } catch (error) {
    next(error)
  }
})

<<<<<<< HEAD
// Detalle de la carpeta privada asociada a una solicitud (metadatos, historial de avance y documentos)
router.get('/solicitudes/:id/carpeta', async (request, response, next) => {
  try {
    assertUuid(request.params.id)

    const { data: solicitud, error: reqError } = await supabase
      .from('solicitudes')
      .select(`
        id,
        cargo,
        familia_cargo,
        estado,
        created_at,
        responsable:profiles(nombre),
        candidato:candidatos(id,nombre),
        oferta:ofertas(id,cargo,ubicacion,modalidad),
        carpeta:carpetas_postulacion(id,codigo_unico,nombre_carpeta,storage_prefix,created_at)
      `)
      .eq('id', request.params.id)
      .maybeSingle()

    if (reqError) throw reqError
    if (!solicitud) {
      throw new HttpError(404, 'No se encontró la solicitud indicada.')
    }

    const [{ data: docs, error: docsError }, { data: historial, error: histError }] =
      await Promise.all([
        supabase
          .from('documentos')
          .select('id,tipo,nombre_archivo,mime_type,size_bytes,autorizacion_transcripcion,created_at')
          .eq('solicitud_id', request.params.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('historial_estados_solicitud')
          .select('id,estado_anterior,estado_nuevo,comentario,created_at,autor:profiles(nombre)')
          .eq('solicitud_id', request.params.id)
          .order('created_at', { ascending: false }),
      ])

    if (docsError) throw docsError
    if (histError) throw histError

    const carpeta = Array.isArray(solicitud.carpeta) ? solicitud.carpeta[0] : solicitud.carpeta
    const candidato = Array.isArray(solicitud.candidato) ? solicitud.candidato[0] : solicitud.candidato
    const oferta = Array.isArray(solicitud.oferta) ? solicitud.oferta[0] : solicitud.oferta
    const responsable = Array.isArray(solicitud.responsable)
      ? solicitud.responsable[0]
      : solicitud.responsable

    response.json({
      solicitudId: solicitud.id,
      cargo: solicitud.cargo,
      familiaCargo: solicitud.familia_cargo,
      estado: solicitud.estado,
      responsable: responsable?.nombre ?? null,
      fechaSolicitud: solicitud.created_at,
      candidato: candidato ? { id: candidato.id, nombre: candidato.nombre } : null,
      oferta: oferta
        ? { id: oferta.id, cargo: oferta.cargo, ubicacion: oferta.ubicacion, modalidad: oferta.modalidad }
        : null,
      carpeta: carpeta
        ? {
            id: carpeta.id,
            codigoUnico: carpeta.codigo_unico,
            nombreCarpeta: carpeta.nombre_carpeta,
            createdAt: carpeta.created_at,
          }
        : null,
      historialEstados: (historial ?? []).map((item) => {
        const autor = Array.isArray(item.autor) ? item.autor[0] : item.autor
        return {
          id: item.id,
          estadoAnterior: item.estado_anterior,
          estadoNuevo: item.estado_nuevo,
          comentario: item.comentario,
          cambiadoPor: autor?.nombre ?? 'Sistema',
          createdAt: item.created_at,
        }
      }),
      documentos: (docs ?? []).map((doc) => ({
        id: doc.id,
        tipo: doc.tipo,
        nombreArchivo: doc.nombre_archivo || `${doc.tipo}.pdf`,
        mimeType: doc.mime_type,
        sizeBytes: doc.size_bytes,
        autorizacionTranscripcion: Boolean(doc.autorizacion_transcripcion),
        createdAt: doc.created_at,
      })),
    })
=======
router.get('/usuarios', requirePermission('usuarios:gestionar'), async (_request, response, next) => {
  try {
    response.json(await requestsRepository.listTeam())
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
  } catch (error) {
    next(error)
  }
})

<<<<<<< HEAD
// Descarga temporal (60s) del CV desde almacenamiento privado
router.get('/solicitudes/:id/cv', async (request, response, next) => {
=======
router.get('/solicitudes/:id/cv', requirePermission('cv:ver'), async (request, response, next) => {
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
  try {
    assertUuid(request.params.id)

    // Fuera del alcance del rol responde igual que si no existiera.
    const visible = await requestsRepository.canSeeRequest(
      request.params.id,
      getRequestScope(request.user),
    )
    if (!visible) {
      throw new HttpError(404, 'No se encontró el CV de esta solicitud.')
    }
    if (config.demoAccess) {
      throw new HttpError(404, 'Las solicitudes de prueba no tienen CV.')
    }

    const { data: documento, error: documentError } = await supabase
      .from('documentos')
      .select('bucket,storage_path,nombre_archivo')
      .eq('solicitud_id', request.params.id)
      .eq('tipo', 'cv')
      .maybeSingle()

    if (documentError) throw documentError
    if (!documento) {
      throw new HttpError(404, 'No se encontró el CV de esta solicitud.')
    }

    const { data, error } = await supabase.storage
      .from(documento.bucket)
      .createSignedUrl(documento.storage_path, SIGNED_URL_SECONDS, {
        download: documento.nombre_archivo || true,
      })

    if (error) throw error
    response.json({
      signedUrl: data.signedUrl,
      expiresInSeconds: SIGNED_URL_SECONDS,
      fileName: documento.nombre_archivo || 'curriculum',
    })
  } catch (error) {
    next(error)
  }
})

<<<<<<< HEAD
// Descarga temporal (60s) de cualquier documento privado dentro de la carpeta de la solicitud
router.get('/solicitudes/:id/documentos/:docId/descarga', async (request, response, next) => {
  try {
    assertUuid(request.params.id)
    assertUuid(request.params.docId)

    const { data: documento, error: documentError } = await supabase
      .from('documentos')
      .select('bucket,storage_path,nombre_archivo')
      .eq('id', request.params.docId)
      .eq('solicitud_id', request.params.id)
      .maybeSingle()

    if (documentError) throw documentError
    if (!documento) {
      throw new HttpError(404, 'No se encontró el documento solicitado en esta carpeta.')
    }

    const { data, error } = await supabase.storage
      .from(documento.bucket)
      .createSignedUrl(documento.storage_path, SIGNED_URL_SECONDS, {
        download: documento.nombre_archivo || true,
      })

    if (error) throw error
    response.json({
      signedUrl: data.signedUrl,
      expiresInSeconds: SIGNED_URL_SECONDS,
      fileName: documento.nombre_archivo || 'documento',
    })
  } catch (error) {
    next(error)
  }
})

// Subida de informe psicolaboral o notas/transcripción de entrevista a la carpeta privada
router.post(
  '/solicitudes/:id/documentos',
  requireRole(ROLES.ADMIN, ROLES.ANALISTA, ROLES.EVALUADOR),
  uploadExpediente.single('archivo'),
  async (request, response, next) => {
    let storagePath

    try {
      assertUuid(request.params.id)
      const tipo = typeof request.body?.tipo === 'string' ? request.body.tipo.trim() : ''

      if (tipo !== 'informe_psicolaboral' && tipo !== 'notas_entrevista') {
        throw new HttpError(400, 'El tipo de documento debe ser informe psicolaboral o notas de entrevista.')
      }

      const autorizacionTranscripcion =
        request.body?.autorizacionTranscripcion === 'true' ||
        request.body?.autorizacionTranscripcion === true

      if (tipo === 'notas_entrevista' && !autorizacionTranscripcion) {
        throw new HttpError(
          400,
          'Debes marcar la casilla de autorización del postulante para subir notas o transcripción de entrevista.',
        )
      }

      if (tipo === 'informe_psicolaboral') {
        validateUploadedDocument(
          request.file,
          ACCEPTED_REPORT_TYPES,
          'informe psicolaboral',
          'PDF, DOC o DOCX',
        )
      } else {
        validateUploadedDocument(
          request.file,
          ACCEPTED_NOTES_TYPES,
          'notas o transcripción de entrevista',
          'PDF, DOC, DOCX o TXT',
        )
      }

      const { data: carpeta, error: folderError } = await supabase
        .from('carpetas_postulacion')
        .select('storage_prefix')
        .eq('solicitud_id', request.params.id)
        .maybeSingle()

      if (folderError) throw folderError
      if (!carpeta) {
        throw new HttpError(404, 'No existe una carpeta privada asociada a esta solicitud.')
      }

      const safeFileName = sanitizedFilename(request.file.originalname, tipo)
      const stamp = Date.now()
      storagePath = `${carpeta.storage_prefix}/${tipo}-${stamp}-${safeFileName}`

      const { error: uploadError } = await supabase.storage
        .from(config.expedientesBucket)
        .upload(storagePath, request.file.buffer, {
          contentType: request.file.mimetype,
          upsert: false,
        })
      if (uploadError) throw uploadError

      const { data: inserted, error: insertError } = await supabase
        .from('documentos')
        .insert({
          solicitud_id: request.params.id,
          tipo,
          bucket: config.expedientesBucket,
          storage_path: storagePath,
          nombre_archivo: safeFileName,
          mime_type: request.file.mimetype,
          size_bytes: request.file.size,
          autorizacion_transcripcion: tipo === 'notas_entrevista' ? true : false,
          subido_por: request.user.id,
        })
        .select('id,tipo,nombre_archivo,mime_type,size_bytes,autorizacion_transcripcion,created_at')
        .single()

      if (insertError) throw insertError

      await logRecruitmentNotification({
        solicitudId: request.params.id,
        tipoEvento: 'documento_cargado',
        asunto: `Documento agregado al expediente (${tipo})`,
        detalle: `Archivo "${safeFileName}" incorporado a la carpeta privada.`,
        creadoPor: request.user.id,
      })

      response.status(201).json({
        id: inserted.id,
        tipo: inserted.tipo,
        nombreArchivo: inserted.nombre_archivo,
        mimeType: inserted.mime_type,
        sizeBytes: inserted.size_bytes,
        autorizacionTranscripcion: Boolean(inserted.autorizacion_transcripcion),
        createdAt: inserted.created_at,
      })
    } catch (error) {
      if (storagePath) await removeStorageObject(config.expedientesBucket, storagePath)
      next(error)
    }
  },
)

router.get('/plantillas', async (_request, response, next) => {
=======
router.get('/plantillas', requirePermission('plantillas:ver'), async (_request, response, next) => {
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
  try {
    if (config.demoAccess) return response.json([])

    const { data, error } = await supabase
      .from('plantillas')
      .select('id,nombre,version')
      .eq('activa', true)
      .order('nombre', { ascending: true })

    if (error) throw error
    return response.json(data.map(({ id, nombre, version }) => ({ id, name: nombre, version })))
  } catch (error) {
    return next(error)
  }
})

router.get('/plantillas/:id/descarga', requirePermission('plantillas:ver'), async (request, response, next) => {
  try {
    assertUuid(request.params.id)
    if (config.demoAccess) throw new HttpError(404, 'No se encontró la plantilla.')

    const { data: plantilla, error: templateError } = await supabase
      .from('plantillas')
      .select('storage_path')
      .eq('id', request.params.id)
      .eq('activa', true)
      .maybeSingle()

    if (templateError) throw templateError
    if (!plantilla) {
      throw new HttpError(404, 'No se encontró la plantilla.')
    }

    const { data, error } = await supabase.storage
      .from(config.templatesBucket)
      .createSignedUrl(plantilla.storage_path, SIGNED_URL_SECONDS, { download: true })

    if (error) throw error
    response.json({ signedUrl: data.signedUrl })
  } catch (error) {
    next(error)
  }
})

export { router }
