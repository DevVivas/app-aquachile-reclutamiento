import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import GestionEquipoRolesPage from './GestionEquipoRolesPage.jsx'
import * as useAuthModule from '@/auth/useAuth.js'
import * as equipoService from '@/services/equipoService.js'

vi.mock('@/auth/useAuth.js', () => ({
  useAuth: vi.fn(),
}))

vi.mock('@/services/equipoService.js', () => ({
  getTeamAndNotifications: vi.fn(),
  updateTeamMemberRole: vi.fn(),
}))

describe('Gestión de equipo, roles RBAC y notificaciones (v6)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthModule.useAuth.mockReturnValue({
      user: { id: 'admin-1', nombre: 'Renato Admin', email: 'renato@aquachile.com', rol: 'admin' },
    })
  })

  it('muestra la matriz de roles, colaboradores y permite actualizar el rol de un analista', async () => {
    equipoService.getTeamAndNotifications.mockResolvedValue({
      miembros: [
        {
          id: 'admin-1',
          nombre: 'Renato Admin',
          email: 'renato@aquachile.com',
          rol: 'admin',
          area: 'Selección y Desarrollo',
          activo: true,
        },
        {
          id: 'user-2',
          nombre: 'Camila Soto',
          email: 'camila@aquachile.com',
          rol: 'analista',
          area: 'Reclutamiento Sur',
          activo: true,
        },
      ],
      notificacionesRecientes: [
        {
          id: 'notif-1',
          solicitudId: 'sol-1',
          tipoEvento: 'asignacion_responsable',
          destinatarioEmail: 'camila@aquachile.com',
          destinatarioNombre: 'Camila Soto',
          asunto: 'Nueva asignación: Jefe de Centro',
          detalle: 'Responsable asignado: Camila Soto (analista).',
          estadoEnvio: 'registrada',
          createdAt: '2026-10-17T12:00:00Z',
        },
      ],
    })

    equipoService.updateTeamMemberRole.mockResolvedValue({
      id: 'user-2',
      nombre: 'Camila Soto',
      email: 'camila@aquachile.com',
      rol: 'evaluador',
      area: 'Reclutamiento Sur',
      activo: true,
    })

    render(
      <MemoryRouter>
        <GestionEquipoRolesPage />
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { name: /Equipo, roles y auditoría de notificaciones/i }),
    ).toBeInTheDocument()

    const selectCamila = screen.getByLabelText(/Rol de Camila Soto/i)
    fireEvent.change(selectCamila, { target: { value: 'evaluador' } })

    expect(await screen.findByText(/Permisos actualizados para Camila Soto/i)).toBeInTheDocument()
    expect(screen.getByText(/Nueva asignación: Jefe de Centro/i)).toBeInTheDocument()
  })
})
