export const REQUEST_STATUS = {
  PENDING: 'Pendiente',
  IN_PROGRESS: 'En proceso',
  FINISHED: 'Finalizada',
}

export const isOpen = (request) => request.status !== REQUEST_STATUS.FINISHED

export const STATUS_FILTER_ALL = 'Todos'
