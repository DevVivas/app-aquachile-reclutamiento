import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ReportesEjecutivosPage from './ReportesEjecutivosPage.jsx'
import * as catalogoService from '@/services/catalogoService.js'
import * as reportesService from '@/services/reportesService.js'

vi.mock('@/services/catalogoService.js', () => ({
  getPublicCatalog: vi.fn(),
}))

vi.mock('@/services/reportesService.js', () => ({
  getExecutiveReport: vi.fn(),
}))

describe('Reportes, métricas y resumen ejecutivo (v5)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    catalogoService.getPublicCatalog.mockResolvedValue({
      rubros: [{ nombre: 'Operaciones y Logística', descripcion: '' }],
      cargos: [],
    })
  })

  it('renderiza los KPIs ejecutivos, desglose por rubro y habilita exportación CSV', async () => {
    reportesService.getExecutiveReport.mockResolvedValue({
      generadoEn: '2026-10-16T18:00:00Z',
      kpis: {
        totalPostulaciones: 12,
        pendientes: 4,
        enEvaluacion: 5,
        completadas: 2,
        descartadas: 1,
        tasaFinalizacionPct: 17,
        promedioDiasCierre: 4.5,
        conInformePsicolaboral: 3,
        conNotasEntrevista: 4,
        conOferta: 9,
        espontaneas: 3,
      },
      ofertas: {
        total: 6,
        publicadas: 4,
        borradores: 1,
        cerradas: 1,
        vacantesAbiertas: 7,
      },
      porFamilia: [
        {
          familiaCargo: 'Operaciones y Logística',
          total: 8,
          pendientes: 3,
          enEvaluacion: 3,
          completadas: 2,
          descartadas: 0,
        },
      ],
      porAnalista: [
        {
          analista: 'Renato',
          totalAsignadas: 8,
          enEvaluacion: 3,
          completadas: 2,
        },
      ],
      detalle: [
        {
          id: 'sol-1',
          codigoCarpeta: 'AQ-2026-1A2B3C4D',
          candidato: 'María González',
          cargo: 'Jefe de Centro',
          familiaCargo: 'Operaciones y Logística',
          origen: 'Oferta publicada',
          estado: 'Completada',
          responsable: 'Renato',
          fechaIngreso: '2026-10-10',
          diasProceso: 4,
          tieneInforme: true,
          tieneNotas: true,
        },
      ],
    })

    render(
      <MemoryRouter>
        <ReportesEjecutivosPage />
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { name: /Reportes, métricas y resumen ejecutivo/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.getByText('17%')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Exportar CSV \/ Excel/i })).toBeEnabled()
    expect(screen.getByText('AQ-2026-1A2B3C4D')).toBeInTheDocument()
  })
})
