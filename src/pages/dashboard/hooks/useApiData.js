import { useEffect, useState } from 'react'

/**
 * Carga datos de la API con estado de carga, error y reintento.
 * `load` recibe { signal } y debe ser una función estable (definida fuera del componente).
 */
export function useApiData(load) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ attempt: -1, data: null, error: null })

  useEffect(() => {
    const controller = new AbortController()

    load({ signal: controller.signal })
      .then((data) => setResult({ attempt, data, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult({ attempt, data: null, error: error.message })
        }
      })

    return () => controller.abort()
  }, [load, attempt])

  const loading = result.attempt !== attempt
  return {
    loading,
    error: loading ? null : result.error,
    data: loading ? null : result.data,
    retry: () => setAttempt((current) => current + 1),
  }
}
