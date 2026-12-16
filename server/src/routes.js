import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { authRouter, requireAuth } from './auth.js'
import { config } from './config.js'
import { HttpError } from './errors.js'
import { hasValidSignature } from './fileSignature.js'
import { createRateLimiter } from './rateLimit.js'
import { supabase } from './supabase.js'
import {
  validateCandidateName,
  validateJobFamilyName,
  validateJobTitle,
  validateOfferPayload,
  validateOfferStatusChange,
} from './validation.js'

const MAX_CV_BYTES = 10 * 1024 * 1024
const SIGNED_URL_SECONDS = 60
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const ACCEPTED_CV_TYPES = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

const router = Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CV_BYTES, files: 1, fields: 5 },
})
const submitLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 30,
  message: 'Demasiadas solicitudes desde esta red. Intenta nuevamente más tarde.',
})

function assertUuid(value) {
  if (!UUID_PATTERN.test(value)) {
    throw new HttpError(400, 'El identificador no es válido.')
  }
}

function sanitizedFilename(originalName) {
  const extension = path.extname(originalName).toLowerCase()
  const baseName = path.basename(originalName, path.extname(originalName))
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)

  return `${baseName || 'curriculum'}${extension}`
}

function validateCv(file) {
  if (!file) {
    throw new HttpError(400, 'El archivo CV es obligatorio.')
  }

  const extension = path.extname(file.originalname).toLowerCase()
  if (!ACCEPTED_CV_TYPES[extension] || ACCEPTED_CV_TYPES[extension] !== file.mimetype) {
    throw new HttpError(400, 'El CV debe ser PDF, DOC o DOCX con un tipo de archivo válido.')
  }
  if (!hasValidSignature(extension, file.buffer)) {
    throw new HttpError(400, 'El contenido del archivo no corresponde a un PDF, DOC o DOCX válido.')
  }
}

async function assertJobFamilyExists(jobFamily) {
  const { data, error } = await supabase
    .from('familias_cargo')
    .select('nombre')
    .eq('nombre', jobFamily)
    .maybeSingle()

  if (error) throw error
  if (!data) throw new HttpError(400, 'La familia de cargo no es válida.')
}

async function removeUploadedCv(cvPath) {
  try {
    const { error } = await supabase.storage.from(config.cvBucket).remove([cvPath])
    if (error) console.error('No fue posible eliminar un CV huérfano.')
  } catch {
    console.error('No fue posible eliminar un CV huérfano.')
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

router.get('/health', (_request, response) => {
  response.status(200).json({ status: 'ok' })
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

// Público: formulario de solicitud (con límite de frecuencia por IP).
router.post(
  '/evaluaciones/iniciar',
  submitLimiter,
  upload.single('cv'),
  async (request, response, next) => {
    let cvPath

    try {
      const body = request.body ?? {}
      const candidateName = validateCandidateName(body.candidateName)
      let jobFamily = validateJobFamilyName(body.jobFamily)
      let jobTitle = validateJobTitle(body.jobTitle)
      validateCv(request.file)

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

        // Asegura coherencia exacta con la oferta publicada.
        jobTitle = oferta.cargo
        jobFamily = oferta.familia_cargo
      } else {
        await assertJobFamilyExists(jobFamily)
      }

      // 1) Sube el CV; 2) crea candidato + solicitud + documento en una sola transacción.
      const requestId = randomUUID()
      cvPath = `${requestId}/${sanitizedFilename(request.file.originalname)}`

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
      })
      if (createError) throw createError

      // TODO(daniel): Enviar correo de confirmación con Resend al postulante y analista.

      response.status(201).json({ id: requestId })
    } catch (error) {
      if (cvPath) await removeUploadedCv(cvPath)
      next(error)
    }
  },
)

router.use('/auth', authRouter)

// Desde aquí, todo requiere sesión y un perfil autorizado.
// TODO(daniel): Aplicar middleware granular de permisos por rol (admin, analista, evaluador, jefatura).
router.use(requireAuth)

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

router.post('/admin/ofertas', async (request, response, next) => {
  try {
    const payload = validateOfferPayload(request.body ?? {})
    await assertJobFamilyExists(payload.familia_cargo)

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
})

router.put('/admin/ofertas/:id', async (request, response, next) => {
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
})

router.patch('/admin/ofertas/:id/estado', async (request, response, next) => {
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
})

router.get('/solicitudes', async (_request, response, next) => {
  try {
    const { data, error } = await supabase
      .from('solicitudes')
      .select('id,candidato_id,oferta_id,cargo,familia_cargo,estado,created_at,responsable:profiles(nombre)')
      .order('created_at', { ascending: false })
      .limit(500)

    if (error) throw error

    response.json(data.map((solicitud) => ({
      id: solicitud.id,
      candidateId: solicitud.candidato_id,
      offerId: solicitud.oferta_id ?? null,
      jobTitle: solicitud.cargo,
      jobFamily: solicitud.familia_cargo,
      owner: solicitud.responsable?.nombre ?? null,
      requestedAt: solicitud.created_at.slice(0, 10),
      status: solicitud.estado,
    })))
  } catch (error) {
    next(error)
  }
})

router.get('/candidatos', async (_request, response, next) => {
  try {
    const { data, error } = await supabase
      .from('candidatos')
      .select('id,nombre')
      .order('created_at', { ascending: false })
      .limit(500)

    if (error) throw error
    response.json(data.map(({ id, nombre }) => ({ id, name: nombre })))
  } catch (error) {
    next(error)
  }
})

router.get('/solicitudes/:id/cv', async (request, response, next) => {
  try {
    assertUuid(request.params.id)

    const { data: documento, error: documentError } = await supabase
      .from('documentos')
      .select('bucket,storage_path')
      .eq('solicitud_id', request.params.id)
      .eq('tipo', 'cv')
      .maybeSingle()

    if (documentError) throw documentError
    if (!documento) {
      throw new HttpError(404, 'No se encontró el CV de esta solicitud.')
    }

    const { data, error } = await supabase.storage
      .from(documento.bucket)
      .createSignedUrl(documento.storage_path, SIGNED_URL_SECONDS)

    if (error) throw error
    response.json({ signedUrl: data.signedUrl })
  } catch (error) {
    next(error)
  }
})

router.get('/plantillas', async (_request, response, next) => {
  try {
    const { data, error } = await supabase
      .from('plantillas')
      .select('id,nombre,version')
      .eq('activa', true)
      .order('nombre', { ascending: true })

    if (error) throw error
    response.json(data.map(({ id, nombre, version }) => ({ id, name: nombre, version })))
  } catch (error) {
    next(error)
  }
})

router.get('/plantillas/:id/descarga', async (request, response, next) => {
  try {
    assertUuid(request.params.id)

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
