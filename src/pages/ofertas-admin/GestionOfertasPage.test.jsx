import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import GestionOfertasPage from './GestionOfertasPage.jsx'
import * as ofertasService from '@/services/ofertasService.js'

vi.mock('@/services/ofertasService.js', () => ({
  getAdminOffers: vi.fn(),
  createOffer: vi.fn(),
  updateOffer: vi.fn(),
  changeOfferStatus: vi.fn(),
}))

const INITIAL_OFFERS = [
  {
    id: '33333333-3333-4333-8333-333333333333',
    cargo: 'Jefe de Turno Planta de Proceso',
    familiaCargo: 'Operaciones y Logística',
    ubicacion: 'Calbuco, Región de Los Lagos',
    modalidad: 'Presencial',
    fechaPublicacion: '2026-12-10',
    fechaCierre: '2026-12-30',
    vacantes: 1,
    requisitos: 'Ingeniería en Alimentos y experiencia en HACCP.',
    funciones: 'Liderar turno de fileteo y empaque.',
    beneficios: 'Casino y bus de acercamiento.',
    rangoSalarial: '$1.800.000 - $2.150.000 líquidos',
    estado: 'Borrador',
    motivoCierre: null,
  },
]

describe('Gestión interna de ofertas (v1)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ofertasService.getAdminOffers.mockResolvedValue(INITIAL_OFFERS)
  })

  it('permite crear una oferta nueva y cambiar el estado de borrador a publicada y cerrada', async () => {
    const user = userEvent.setup()

    ofertasService.createOffer.mockResolvedValue({
      id: '44444444-4444-4444-8444-444444444444',
      cargo: 'Chef Ejecutivo Casino Planta',
      familiaCargo: 'Operaciones y Logística',
      ubicacion: 'Puerto Montt',
      modalidad: 'Presencial',
      fechaPublicacion: '2026-12-16',
      fechaCierre: '2027-01-15',
      vacantes: 2,
      requisitos: 'Título técnico o profesional en gastronomía.',
      funciones: 'Supervisar producción diaria de alimentación.',
      beneficios: 'Seguro complementario y movilización.',
      rangoSalarial: '$1.100.000 - $1.300.000 líquidos',
      estado: 'Publicada',
      motivoCierre: null,
    })

    ofertasService.changeOfferStatus.mockImplementation(async (id, { estado, motivoCierre }) => ({
      ...INITIAL_OFFERS[0],
      id,
      estado,
      motivoCierre: motivoCierre ?? null,
    }))

    render(<GestionOfertasPage />)

    expect(await screen.findByText('Jefe de Turno Planta de Proceso')).toBeInTheDocument()

    // Publicar oferta en borrador
    await user.click(screen.getByRole('button', { name: 'Publicar' }))
    await waitFor(() => {
      expect(ofertasService.changeOfferStatus).toHaveBeenCalledWith(
        '33333333-3333-4333-8333-333333333333',
        { estado: 'Publicada', motivoCierre: undefined },
      )
    })

    // Crear nueva oferta
    await user.click(screen.getByRole('button', { name: '+ Nueva oferta' }))
    await user.type(screen.getByLabelText(/Nombre del cargo/i), 'Chef Ejecutivo Casino Planta')
    await user.selectOptions(screen.getByLabelText(/Familia del cargo/i), 'Operaciones y Logística')
    await user.type(screen.getByLabelText(/Ubicación/i), 'Puerto Montt')
    await user.type(screen.getByLabelText(/Rango salarial/i), '$1.100.000 - $1.300.000 líquidos')
    await user.type(
      screen.getByLabelText(/Funciones del cargo/i),
      'Supervisar producción diaria de alimentación.',
    )
    await user.type(
      screen.getByLabelText(/Requisitos/i),
      'Título técnico o profesional en gastronomía.',
    )
    await user.type(screen.getByLabelText(/Beneficios/i), 'Seguro complementario y movilización.')

    await user.click(screen.getByRole('button', { name: 'Guardar y publicar' }))

    expect(await screen.findByText('Chef Ejecutivo Casino Planta')).toBeInTheDocument()
  })
})
