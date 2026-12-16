const DAY_MS = 24 * 60 * 60 * 1000

/** Días transcurridos desde una fecha YYYY-MM-DD, en texto. */
export function waitingTime(isoDate) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(`${isoDate}T00:00:00`)) / DAY_MS))
  if (days === 0) return 'Llegó hoy'
  return `Hace ${days} ${days === 1 ? 'día' : 'días'}`
}
