import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PortalOfertasPage from './PortalOfertasPage.jsx'
import DetalleOfertaPage from './DetalleOfertaPage.jsx'
import FormularioPage from '@/pages/formulario/FormularioPage.jsx'
import * as ofertasService from '@/services/ofertasService.js'
import * as evaluacionesService from '@/services/evaluacionesService.js'

vi.mock('@/services/ofertasService.js', () => ({
  getPublicOffers: vi.fn(),
  getPublicOfferById: vi.fn(),
}))

vi.mock('@/services/evaluacionesService.js', () => ({
  iniciarEvaluacion: vi.fn(),
}))

const MOCK_OFFERS = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    cargo: 'Buzo Intermedio Centro de Cultivo',
    familiaCargo: 'Operaciones y Logística',
    ubicacion: 'Quellón, Chiloé',
    modalidad: 'Turnos / Faena',
    fechaPublicacion: '2026-12-10',
    fechaCierre: '2026-12-30',
    vacantes: 3,
    requisitos: 'Matrícula de Buzo Intermedio vigente otorgada por DIRECTEMAR.',
    funciones: 'Ejecutar inmersiones de inspección y mantención de redes.',
    beneficios: 'Seguro complementario, alimentación y traslado.',
    rangoSalarial: '$1.250.000 - $1.450.000 líquidos',
    estado: 'Publicada',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    cargo: 'Analista TI/QA Sistemas Productivos',
    familiaCargo: 'Tecnología e Informática',
    ubicacion: 'Puerto Montt, Región de Los Lagos',
    modalidad: 'Híbrida',
    fechaPublicacion: '2026-12-12',
    fechaCierre: '2027-01-10',
    vacantes: 1,
    requisitos: 'Experiencia en QA, pruebas automatizadas y SQL.',
    funciones: 'Diseñar y ejecutar planes de prueba funcionales.',
    beneficios: 'Modalidad híbrida y seguro de salud.',
    rangoSalarial: '$1.650.000 - $1.950.000 líquidos',
    estado: 'Publicada',
  },
]

describe('Portal público de ofertas y postulación (v1)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ofertasService.getPublicOffers.mockResolvedValue(MOCK_OFFERS)
    ofertasService.getPublicOfferById.mockImplementation(async (id) =>
      MOCK_OFFERS.find((o) => o.id === id),
    )
    evaluacionesService.iniciarEvaluacion.mockResolvedValue(undefined)
  })

  it('lista las ofertas publicadas y permite filtrar por búsqueda, familia y modalidad', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<PortalOfertasPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Buzo Intermedio Centro de Cultivo')).toBeInTheDocument()
    expect(screen.getByText('Analista TI/QA Sistemas Productivos')).toBeInTheDocument()

    // Búsqueda por texto
    await user.type(screen.getByLabelText(/Buscar cargo o palabra clave/i), 'Buzo')
    expect(screen.getByText('Buzo Intermedio Centro de Cultivo')).toBeInTheDocument()
    expect(screen.queryByText('Analista TI/QA Sistemas Productivos')).not.toBeInTheDocument()

    // Limpiar filtros
    await user.click(screen.getByRole('button', { name: /Limpiar filtros/i }))
    expect(screen.getByText('Analista TI/QA Sistemas Productivos')).toBeInTheDocument()

    // Filtro por familia del cargo
    await user.selectOptions(screen.getByLabelText(/Familia del cargo/i), 'Tecnología e Informática')
    expect(screen.queryByText('Buzo Intermedio Centro de Cultivo')).not.toBeInTheDocument()
    expect(screen.getByText('Analista TI/QA Sistemas Productivos')).toBeInTheDocument()
  })

  it('navega al detalle de la oferta y permite postular ligado a esa vacante', async () => {
    const user = userEvent.setup()
    HTMLDialogElement.prototype.showModal = vi.fn(function showModal() {
      this.open = true
    })
    HTMLDialogElement.prototype.close = vi.fn(function close() {
      this.open = false
    })

    render(
      <MemoryRouter initialEntries={['/ofertas/11111111-1111-4111-8111-111111111111']}>
        <Routes>
          <Route path="/ofertas/:id" element={<DetalleOfertaPage />} />
          <Route path="/postular" element={<FormularioPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Buzo Intermedio Centro de Cultivo' })).toBeInTheDocument()
    expect(screen.getByText('$1.250.000 - $1.450.000 líquidos')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /Postular a esta oferta/i }))

    expect(await screen.findByText(/Postulando a la vacante/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Nombre del cargo/i)).toHaveValue('Buzo Intermedio Centro de Cultivo')

    await user.type(screen.getByLabelText(/Nombre completo del candidato/i), 'camila andrea soto')
    const file = new File(['%PDF-1.4 contenido'], 'cv-camila.pdf', { type: 'application/pdf' })
    await user.upload(screen.getByLabelText(/Curriculum Vitae/i), file)

    await user.click(screen.getByRole('button', { name: /Enviar postulación/i }))

    await waitFor(() => {
      expect(evaluacionesService.iniciarEvaluacion).toHaveBeenCalledWith(
        expect.objectContaining({
          candidateName: 'Camila Andrea Soto',
          jobFamily: 'Operaciones y Logística',
          jobTitle: 'Buzo Intermedio Centro de Cultivo',
          ofertaId: '11111111-1111-4111-8111-111111111111',
        }),
      )
    })
  })
})
