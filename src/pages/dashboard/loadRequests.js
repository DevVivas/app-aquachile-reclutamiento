import { getCandidates, getRequests } from '@/services/solicitudesService.js'

/** Solicitudes visibles para el rol, con sus candidatos indexados por id. */
export async function loadRequests(options) {
  const [requests, candidates] = await Promise.all([getRequests(options), getCandidates(options)])
  return {
    requests,
    candidates,
    candidateById: Object.fromEntries(candidates.map((candidate) => [candidate.id, candidate])),
  }
}
