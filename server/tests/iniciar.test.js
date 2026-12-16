import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Supabase se reemplaza por un doble: las pruebas no usan servicios reales.
const mocks = vi.hoisted(() => ({
  maybeSingle: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  rpc: vi.fn(),
}))

vi.mock('../src/supabase.js', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }),
    }),
    storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) },
    rpc: mocks.rpc,
  },
}))

const { app } = await import('../src/app.js')

const PDF = Buffer.from('%PDF-1.4 curriculum ficticio')
const VALID_FIELDS = {
  candidateName: 'María González Pérez',
  jobFamily: 'Operaciones',
  jobTitle: 'Jefe de Planta',
}

function submit(fields = VALID_FIELDS, file = { buffer: PDF, filename: 'cv.pdf', contentType: 'application/pdf' }) {
  let call = request(app).post('/api/evaluaciones/iniciar')
  for (const [name, value] of Object.entries(fields)) {
    if (value !== undefined) call = call.field(name, value)
  }
  if (file) {
    call = call.attach('cv', file.buffer, { filename: file.filename, contentType: file.contentType })
  }
  return call
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.maybeSingle.mockResolvedValue({ data: { nombre: 'Operaciones' }, error: null })
  mocks.upload.mockResolvedValue({ error: null })
  mocks.remove.mockResolvedValue({ error: null })
  mocks.rpc.mockResolvedValue({ error: null })
})

describe('POST /api/evaluaciones/iniciar', () => {
  it('crea la solicitud y responde 201 con su id', async () => {
    const response = await submit()

    expect(response.status).toBe(201)
    expect(response.body.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(mocks.upload).toHaveBeenCalledTimes(1)
    expect(mocks.rpc).toHaveBeenCalledWith(
      'crear_solicitud',
      expect.objectContaining({
        p_nombre: 'María González Pérez',
        p_cargo: 'Jefe de Planta',
        p_familia_cargo: 'Operaciones',
      }),
    )
  })

  it('acepta cargos reales que antes se rechazaban', async () => {
    const response = await submit({ ...VALID_FIELDS, jobTitle: 'Analista TI/QA' })
    expect(response.status).toBe(201)
  })

  it('rechaza un nombre inválido con un mensaje específico', async () => {
    const response = await submit({ ...VALID_FIELDS, candidateName: 'Ana' })

    expect(response.status).toBe(400)
    expect(response.body.error).toMatch(/al menos 5 caracteres/)
    expect(mocks.upload).not.toHaveBeenCalled()
  })

  it('rechaza un cargo inválido', async () => {
    const response = await submit({ ...VALID_FIELDS, jobTitle: '2do Operador' })

    expect(response.status).toBe(400)
    expect(response.body.error).toMatch(/comenzar con una letra/)
  })

  it('rechaza una solicitud sin familia de cargo', async () => {
    const response = await submit({ ...VALID_FIELDS, jobFamily: undefined })

    expect(response.status).toBe(400)
    expect(response.body.error).toMatch(/familia de cargo/)
  })

  it('rechaza una familia de cargo inexistente', async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null })
    const response = await submit()

    expect(response.status).toBe(400)
    expect(response.body.error).toMatch(/familia de cargo no es válida/)
  })

  it('rechaza una solicitud sin CV', async () => {
    const response = await submit(VALID_FIELDS, null)

    expect(response.status).toBe(400)
    expect(response.body.error).toMatch(/CV es obligatorio/)
  })

  it('rechaza un CV con tipo de archivo no permitido', async () => {
    const response = await submit(VALID_FIELDS, {
      buffer: Buffer.from('MZ'),
      filename: 'cv.exe',
      contentType: 'application/octet-stream',
    })

    expect(response.status).toBe(400)
    expect(response.body.error).toMatch(/PDF, DOC o DOCX/)
  })

  it('rechaza un archivo que solo cambió de extensión', async () => {
    const response = await submit(VALID_FIELDS, {
      buffer: Buffer.from('esto no es un pdf'),
      filename: 'cv.pdf',
      contentType: 'application/pdf',
    })

    expect(response.status).toBe(400)
    expect(response.body.error).toMatch(/contenido del archivo/)
  })

  it('rechaza un CV de más de 10 MB', async () => {
    const response = await submit(VALID_FIELDS, {
      buffer: Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024)]),
      filename: 'cv.pdf',
      contentType: 'application/pdf',
    })

    expect(response.status).toBe(413)
    expect(response.body.error).toMatch(/10 MB/)
  })

  it('elimina el CV subido si falla la creación de la solicitud', async () => {
    mocks.rpc.mockResolvedValue({ error: new Error('fallo de base de datos') })
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = await submit()

    expect(response.status).toBe(500)
    expect(response.body.error).toBe('Error interno del servidor.')
    expect(mocks.remove).toHaveBeenCalledTimes(1)
  })
})

describe('GET /api/health', () => {
  it('responde ok', async () => {
    const response = await request(app).get('/api/health')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'ok' })
  })
})
