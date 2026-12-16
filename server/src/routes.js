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

async function assertJobFamilyExists(jobFamily) {
  const { data, error } = await supabase
    .from('familias_cargo')
    .select('nombre')
    .eq('nombre', jobFamily)
    .maybeSingle()

  if (error) throw error
  if (!data) throw new HttpError(400, 'La familia de cargo no es válida.')
}

async function removeStorageObject(bucket, objectPath) {
  try {
    const { error } = await supabase.storage.from(bucket).remove([objectPath])
    if (error) console.error('No fue posible eliminar un archivo huérfano.')
  } catch {
    console.error('No fue posible eliminar un archivo huérfano.')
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

// Público: formulario de solicitud (crea automáticamente carpeta privada con nombre y código único).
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
        await assertJobFamilyExists(jobFamily)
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

      // TODO(daniel): Enviar correo de confirmación con Resend al postulante (incluyendo código de carpeta) y al analista.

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

// Desde aquí, todo requiere sesión y un perfil autorizado.
// TODO(daniel): Aplicar middleware granular de permisos por rol (admin, analista, evaluador, jefatura) y sesión simulada Entra ID.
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
      .select(`
        id,
        candidato_id,
        oferta_id,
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
        folderCode: carpeta?.codigo_unico ?? null,
        folderName: carpeta?.nombre_carpeta ?? null,
        jobTitle: solicitud.cargo,
        jobFamily: solicitud.familia_cargo,
        owner: solicitud.responsable?.nombre ?? null,
        requestedAt: solicitud.created_at.slice(0, 10),
        status: solicitud.estado,
      }
    }))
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

// Detalle de la carpeta privada asociada a una solicitud (metadatos + documentos privados)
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

    const { data: docs, error: docsError } = await supabase
      .from('documentos')
      .select('id,tipo,nombre_archivo,mime_type,size_bytes,autorizacion_transcripcion,created_at')
      .eq('solicitud_id', request.params.id)
      .order('created_at', { ascending: false })

    if (docsError) throw docsError

    const carpeta = Array.isArray(solicitud.carpeta) ? solicitud.carpeta[0] : solicitud.carpeta
    const candidato = Array.isArray(solicitud.candidato) ? solicitud.candidato[0] : solicitud.candidato
    const oferta = Array.isArray(solicitud.oferta) ? solicitud.oferta[0] : solicitud.oferta

    response.json({
      solicitudId: solicitud.id,
      cargo: solicitud.cargo,
      familiaCargo: solicitud.familia_cargo,
      estado: solicitud.estado,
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
  } catch (error) {
    next(error)
  }
})

// Descarga temporal (60s) del CV desde almacenamiento privado
router.get('/solicitudes/:id/cv', async (request, response, next) => {
  try {
    assertUuid(request.params.id)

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
