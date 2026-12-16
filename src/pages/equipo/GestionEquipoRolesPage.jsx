import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/auth/useAuth.js'
import { getTeamAndNotifications, updateTeamMemberRole } from '@/services/equipoService.js'

const ROLE_DEFINITIONS = [
  {
    rol: 'admin',
    titulo: 'Administrador (admin)',
    permisos:
      'Control total: gestión de equipo y roles, ofertas, catálogo de cargos/rubros, expedientes y reportes.',
  },
  {
    rol: 'analista',
    titulo: 'Analista de Selección (analista)',
    permisos:
      'Publicación y cierre de ofertas, mantención de catálogo, asignación de procesos, carpetas y reportes.',
  },
  {
    rol: 'evaluador',
    titulo: 'Evaluador Psicolaboral (evaluador)',
    permisos:
      'Consulta de expedientes, carga de informes psicolaborales y notas autorizadas, y actualización de etapas.',
  },
  {
    rol: 'jefatura',
    titulo: 'Jefatura / Cliente Interno (jefatura)',
    permisos:
      'Acceso de lectura a solicitudes, carpetas de candidatos y tablero de reportes ejecutivos.',
  },
]

export default function GestionEquipoRolesPage() {
  const { user } = useAuth()
  const [miembros, setMiembros] = useState([])
  const [notificaciones, setNotificaciones] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [savingId, setSavingId] = useState('')

  const currentRole = String(user?.rol || '').toLowerCase()
  const isAdmin = currentRole === 'admin'

  const loadData = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const data = await getTeamAndNotifications({ signal })
      setMiembros(data?.miembros ?? [])
      setNotificaciones(data?.notificacionesRecientes ?? [])
    } catch (err) {
      if (err.name === 'AbortError') return
      setError(err.message || 'No se pudo cargar la información del equipo.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadData(controller.signal)
    return () => controller.abort()
  }, [loadData])

  const handleRoleUpdate = async (member, nextRole, nextActivo) => {
    setFeedback('')
    setError('')
    setSavingId(member.id)
    try {
      const updated = await updateTeamMemberRole(member.id, {
        rol: nextRole,
        area: member.area,
        activo: nextActivo,
      })
      setMiembros((prev) => prev.map((m) => (m.id === updated.id ? updated : m)))
      setFeedback(`Permisos actualizados para ${updated.nombre} (${updated.rol}).`)
    } catch (err) {
      setError(err.message || 'No fue posible actualizar los permisos.')
    } finally {
      setSavingId('')
    }
  }

  return (
    <div className="dashboard-content">
      <header className="page-heading">
        <div className="page-heading-card">
          <p className="eyebrow">GOBERNANZA, RBAC Y TRAZABILIDAD · V6</p>
          <h1>Equipo, roles y auditoría de notificaciones</h1>
          <p className="mt-1 text-sm text-[#5A6570]">
            Administra los perfiles internos (Admin, Analista, Evaluador y Jefatura) y supervisa el
            registro de notificaciones de avance y asignaciones.
          </p>
        </div>
      </header>

      {/* Matriz de roles RBAC */}
      <section
        aria-label="Matriz de roles y permisos"
        className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4"
      >
        {ROLE_DEFINITIONS.map((item) => (
          <article
            key={item.rol}
            className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs"
          >
            <span className="inline-block rounded-full bg-[#FDF1EC] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#C03F14]">
              {item.rol}
            </span>
            <h2 className="mt-2 text-sm font-bold text-[#0F172A]">{item.titulo}</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5A6570]">{item.permisos}</p>
          </article>
        ))}
      </section>

      {feedback && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          {feedback}
        </div>
      )}

      {error && (
        <div role="alert" className="dashboard-notice dashboard-error mb-4">
          <h2>Aviso de gestión de equipo</h2>
          <p>{error}</p>
        </div>
      )}

      {loading ? (
        <div className="dashboard-notice">
          <p>Cargando perfiles internos y bitácora de notificaciones…</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Tabla de colaboradores y roles */}
          <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#0F172A]">
                Colaboradores autorizados ({miembros.length})
              </h2>
              {!isAdmin && (
                <span className="text-xs font-medium text-[#64748B]">
                  Solo el rol <strong>admin</strong> puede modificar roles.
                </span>
              )}
            </div>

            {miembros.length === 0 ? (
              <p className="empty-state mt-3">No hay colaboradores registrados en perfiles.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[#64748B]">
                      <th className="py-2 pr-3 font-semibold">Colaborador</th>
                      <th className="px-2 py-2 font-semibold">Área</th>
                      <th className="px-2 py-2 font-semibold">Rol RBAC</th>
                      <th className="pl-2 py-2 text-right font-semibold">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {miembros.map((member) => {
                      const isSelf = member.id === user?.id
                      const isBusy = savingId === member.id
                      return (
                        <tr key={member.id}>
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-[#0F172A]">{member.nombre}</p>
                            <p className="text-[11px] text-[#64748B]">{member.email}</p>
                          </td>
                          <td className="px-2 py-3 text-[#2E3E48]">{member.area}</td>
                          <td className="px-2 py-3">
                            <select
                              aria-label={`Rol de ${member.nombre}`}
                              disabled={!isAdmin || isSelf || isBusy}
                              value={member.rol}
                              onChange={(e) =>
                                handleRoleUpdate(member, e.target.value, member.activo)
                              }
                              className="form-input py-1 text-xs"
                            >
                              <option value="admin">admin</option>
                              <option value="analista">analista</option>
                              <option value="evaluador">evaluador</option>
                              <option value="jefatura">jefatura</option>
                            </select>
                          </td>
                          <td className="pl-2 py-3 text-right">
                            <button
                              type="button"
                              disabled={!isAdmin || isSelf || isBusy}
                              onClick={() =>
                                handleRoleUpdate(member, member.rol, !member.activo)
                              }
                              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                                member.activo
                                  ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              } disabled:cursor-not-allowed disabled:opacity-60`}
                            >
                              {member.activo ? 'Activo' : 'Inactivo'}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Bitácora de notificaciones y asignaciones */}
          <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs lg:col-span-5">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Bitácora de notificaciones ({notificaciones.length})
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Historial automático de asignaciones, cambios de etapa y carga de expedientes.
            </p>

            {notificaciones.length === 0 ? (
              <p className="empty-state mt-4">Aún no se registran eventos de notificación.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {notificaciones.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#0F172A]">{item.asunto}</span>
                      <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold uppercase text-[#5A6570] ring-1 ring-slate-200">
                        {item.estadoEnvio}
                      </span>
                    </div>
                    <p className="mt-1 text-[#5A6570]">{item.detalle}</p>
                    <p className="mt-1.5 text-[11px] text-[#64748B]">
                      {item.destinatarioNombre ? `Para: ${item.destinatarioNombre} · ` : ''}
                      {new Date(item.createdAt).toLocaleString('es-CL')}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
