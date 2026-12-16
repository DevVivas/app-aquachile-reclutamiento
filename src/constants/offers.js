export const OFFER_MODALITIES = ['Presencial', 'Híbrida', 'Remota', 'Turnos / Faena']

export const OFFER_STATUSES = [
  'Borrador',
  'Publicada',
  'Despublicada',
  'Cerrada por cupos',
  'Cerrada administrativamente',
]

export const OFFER_CLOSURE_STATUSES = [
  'Cerrada por cupos',
  'Cerrada administrativamente',
]

export function isOfferClosed(status) {
  return OFFER_CLOSURE_STATUSES.includes(status)
}
