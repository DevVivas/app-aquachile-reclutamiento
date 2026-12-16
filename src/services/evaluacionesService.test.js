import { afterEach, describe, expect, it, vi } from 'vitest'
import { iniciarEvaluacion } from './evaluacionesService.js'

const SOLICITUD = {
  candidateName: '  María González  ',
  jobFamily: 'Operaciones',
  jobTitle: ' Jefe de Planta ',
  cvFile: new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' }),
}

function mockFetch(response) {
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('iniciarEvaluacion', () => {
  it('envía los datos como multipart sin espacios sobrantes', async () => {
    const fetchMock = mockFetch({ ok: true })

    await iniciarEvaluacion(SOLICITUD)

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/evaluaciones/iniciar')
    expect(options.method).toBe('POST')
    expect(options.body.get('candidateName')).toBe('María González')
    expect(options.body.get('jobTitle')).toBe('Jefe de Planta')
    expect(options.body.get('jobFamily')).toBe('Operaciones')
    expect(options.body.get('cv')).toBeInstanceOf(File)
  })

  it('propaga el mensaje de error que devuelve la API', async () => {
    mockFetch({
      ok: false,
      json: async () => ({ error: 'Demasiadas solicitudes desde esta red. Intenta nuevamente más tarde.' }),
    })

    await expect(iniciarEvaluacion(SOLICITUD)).rejects.toThrow(/Demasiadas solicitudes/)
  })

  it('usa un mensaje genérico si la respuesta no es JSON', async () => {
    mockFetch({
      ok: false,
      json: async () => {
        throw new SyntaxError('no es JSON')
      },
    })

    await expect(iniciarEvaluacion(SOLICITUD)).rejects.toThrow(/No se pudo procesar la solicitud/)
  })

  it('informa cuando no hay conexión con el servidor', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(iniciarEvaluacion(SOLICITUD)).rejects.toThrow(/No se pudo conectar/)
  })
})
