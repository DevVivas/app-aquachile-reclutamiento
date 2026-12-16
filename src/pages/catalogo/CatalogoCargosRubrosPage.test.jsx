import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CatalogoCargosRubrosPage from './CatalogoCargosRubrosPage.jsx'
import * as catalogoService from '@/services/catalogoService.js'

vi.mock('@/services/catalogoService.js', () => ({
  getPublicCatalog: vi.fn(),
  getAdminRubros: vi.fn(),
  createRubro: vi.fn(),
  updateRubro: vi.fn(),
  getAdminCatalogCargos: vi.fn(),
  createCatalogCargo: vi.fn(),
  updateCatalogCargo: vi.fn(),
  uploadCatalogCargoDoc: vi.fn(),
  getCatalogCargoDocSignedUrl: vi.fn(),
}))

const MOCK_RUBROS = [
  {
    nombre: 'Operaciones y Logística',
    descripcion: 'Centros de cultivo, logística marítima y plantas',
    activa: true,
  },
  {
    nombre: 'Salud y Nutrición',
    descripcion: 'Sanidad acuícola y veterinaria',
    activa: true,
  },
]

const MOCK_CARGOS = [
  {
    id: '33333333-3333-4333-8333-333333333333',
    nombre: 'Buzo Intermedio Centro de Cultivo',
    familiaCargo: 'Operaciones y Logística',
    descripcionResumen: 'Inmersión e inspección de redes y fondeos',
    activo: true,
    descripcionDoc: null,
    pautaDoc: null,
  },
]

describe('Panel administrativo de cargos y rubros (v3)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    catalogoService.getAdminRubros.mockResolvedValue(MOCK_RUBROS)
    catalogoService.getAdminCatalogCargos.mockResolvedValue(MOCK_CARGOS)
  })

  it('permite crear un nuevo rubro y desactivar un rubro existente preservando históricos', async () => {
    const user = userEvent.setup()
    catalogoService.createRubro.mockResolvedValue({
      nombre: 'Innovación y Biotecnología',
      descripcion: 'Desarrollo genético y laboratorio',
      activa: true,
    })
    catalogoService.updateRubro.mockResolvedValue({
      ...MOCK_RUBROS[1],
      activa: false,
    })

    render(
      <MemoryRouter>
        <CatalogoCargosRubrosPage />
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { name: /Cargos, rubros y pautas de entrevista/i }),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText(/Nombre del rubro/i), 'Innovación y Biotecnología')
    await user.type(screen.getByLabelText(/Descripción breve/i), 'Desarrollo genético y laboratorio')
    await user.click(screen.getByRole('button', { name: /Agregar rubro/i }))

    expect(await screen.findByText('Innovación y Biotecnología')).toBeInTheDocument()

    const desactivarButtons = screen.getAllByRole('button', { name: 'Desactivar' })
    await user.click(desactivarButtons[1])

    expect(
      await screen.findByText(/los registros históricos se mantienen intactos/i),
    ).toBeInTheDocument()
  })

  it('permite crear un cargo, adjuntar descripción de cargo y pauta de entrevista', async () => {
    const user = userEvent.setup()
    const createdCargo = {
      id: '44444444-4444-4444-8444-444444444444',
      nombre: 'Jefe de Centro de Cultivo',
      familiaCargo: 'Operaciones y Logística',
      descripcionResumen: 'Responsable integral del centro marítimo',
      activo: true,
      descripcionDoc: null,
      pautaDoc: null,
    }
    catalogoService.createCatalogCargo.mockResolvedValue(createdCargo)
    catalogoService.uploadCatalogCargoDoc
      .mockResolvedValueOnce({
        ...createdCargo,
        descripcionDoc: {
          nombreArchivo: 'descripcion-jefe-centro.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 120000,
        },
      })
      .mockResolvedValueOnce({
        ...createdCargo,
        descripcionDoc: {
          nombreArchivo: 'descripcion-jefe-centro.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 120000,
        },
        pautaDoc: {
          nombreArchivo: 'pauta-entrevista-jefe-centro.docx',
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          sizeBytes: 98000,
        },
      })

    render(
      <MemoryRouter>
        <CatalogoCargosRubrosPage />
      </MemoryRouter>,
    )

    await screen.findByText('Buzo Intermedio Centro de Cultivo')

    await user.type(screen.getByLabelText(/Nombre del cargo/i), 'Jefe de Centro de Cultivo')
    await user.type(
      screen.getByLabelText(/Resumen del perfil/i),
      'Responsable integral del centro marítimo',
    )
    await user.click(screen.getByRole('button', { name: /Agregar cargo/i }))

    expect(await screen.findByText('Jefe de Centro de Cultivo')).toBeInTheDocument()

    const descFile = new File(['%PDF-1.4 desc'], 'descripcion-jefe-centro.pdf', {
      type: 'application/pdf',
    })
    await user.upload(
      screen.getByLabelText(/Adjuntar descripción de cargo para Jefe de Centro de Cultivo/i),
      descFile,
    )

    expect(await screen.findByText('descripcion-jefe-centro.pdf')).toBeInTheDocument()

    const pautaFile = new File(['PKpauta'], 'pauta-entrevista-jefe-centro.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })
    await user.upload(
      screen.getByLabelText(/Adjuntar pauta de entrevista para Jefe de Centro de Cultivo/i),
      pautaFile,
    )

    await waitFor(() => {
      expect(screen.getByText('pauta-entrevista-jefe-centro.docx')).toBeInTheDocument()
    })
  })
})
