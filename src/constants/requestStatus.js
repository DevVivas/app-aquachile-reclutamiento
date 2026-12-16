export const REQUEST_STATUS = {
  PENDING: 'Pendiente',
  IN_PROGRESS: 'En evaluación',
  FINISHED: 'Completada',
  DISCARDED: 'Descartada',
}

export const STATUS_FILTER_ALL = 'Todos'

const CLOSED = [REQUEST_STATUS.FINISHED, REQUEST_STATUS.DISCARDED]

export const isOpen = (request) => !CLOSED.includes(request.status)

/** El filtro de finalizadas incluye también las descartadas. */
export function matchesStatus(request, status) {
  if (status === STATUS_FILTER_ALL) return true
  if (status === REQUEST_STATUS.FINISHED) return !isOpen(request)
  return request.status === status
}
