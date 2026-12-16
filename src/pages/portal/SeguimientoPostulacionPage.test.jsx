import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SeguimientoPostulacionPage from './SeguimientoPostulacionPage.jsx'
import * as carpetaService from '@/services/carpetaService.js'

vi.mock('@/services/carpetaService.js', () => ({
  getSolicitudCarpeta: vi.fn(),
  updateSolicitudEstado: vi.fn(),
  getPublicPostulacionTracking: vi.fn(),
  uploadDocumentoCarpeta: vi.fn(),
  getDocumentoCarpetaSignedUrl: vi.fn(),
}))

describe('Consulta pública de estado de avance en postulación (v4)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('permite consultar el estado de avance y bitácora de hitos con el código único', async () => {
    const user = userEvent.setup()
    carpetaService.getPublicPostulacionTracking.mockResolvedValue({
      codigoSeguimiento: 'AQ-2026-1A2B3C4D',
      postulante: 'María G.',
      cargo: 'Jefe de Centro de Cultivo',
      familiaCargo: 'Operaciones y Logística',
      estadoActual: 'En evaluación',
      descripcionEstado:
        'Tu perfil se encuentra en etapa de entrevistas y evaluación psicolaboral.',
      fechaPostulacion: '2026-10-15T12:00:00Z',
      oferta: {
        cargo: 'Jefe de Centro de Cultivo',
        ubicacion: 'Puerto Montt',
        modalidad: 'Turnos / Faena',
      },
      historial: [
        {
          id: 'h-1',
          estado: 'Pendiente',
          descripcion: 'Postulación recibida y en revisión inicial de antecedentes.',
          fecha: '2026-10-15T12:00:00Z',
        },
        {
          id: 'h-2',
          estado: 'En evaluación',
          descripcion:
            'Tu perfil se encuentra en etapa de entrevistas y evaluación psicolaboral.',
          fecha: '2026-10-16T15:30:00Z',
        },
      ],
    })

    render(
      <MemoryRouter>
        <SeguimientoPostulacionPage />
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText(/Código de seguimiento/i), 'AQ-2026-1A2B3C4D')
    await user.click(screen.getByRole('button', { name: /Consultar avance/i }))

    expect(
      await screen.findByRole('heading', { name: /Jefe de Centro de Cultivo/i }),
    ).toBeInTheDocument()
    expect(screen.getAllByText('En evaluación').length).toBeGreaterThan(0)
    expect(screen.getByText(/Bitácora de hitos/i)).toBeInTheDocument()
  })
})
