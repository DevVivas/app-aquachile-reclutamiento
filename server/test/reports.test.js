import assert from 'node:assert/strict'
import { it } from 'node:test'
import { buildReport } from '../src/reports.js'

const base = { cargo: 'Buzo', familia_cargo: 'Operaciones y Logística', created_at: '2026-12-01T10:00:00Z' }

it('resume estados, plazos y carga por responsable', () => {
  const report = buildReport(
    [
      { ...base, id: 'a', estado: 'Completada', updated_at: '2026-12-05T10:00:00Z', responsable: { nombre: 'Ana' }, oferta_id: 'o1' },
      { ...base, id: 'b', estado: 'Pendiente' },
    ],
    [{ estado: 'Publicada', vacantes: 3 }, { estado: 'Borrador', vacantes: 1 }],
    [{ solicitud_id: 'a', tipo: 'informe_psicolaboral' }],
  )

  assert.equal(report.kpis.totalPostulaciones, 2)
  assert.equal(report.kpis.tasaFinalizacionPct, 50)
  assert.equal(report.kpis.promedioDiasCierre, 4)
  assert.equal(report.kpis.conInformePsicolaboral, 1)
  assert.equal(report.ofertas.vacantesAbiertas, 3)
  assert.deepEqual(report.porAnalista.map(({ analista }) => analista), ['Ana', 'Sin asignar'])
})

it('sin solicitudes no divide por cero', () => {
  const { kpis, detalle } = buildReport([], [], [])
  assert.equal(kpis.tasaFinalizacionPct, 0)
  assert.equal(kpis.promedioDiasCierre, 0)
  assert.deepEqual(detalle, [])
})
