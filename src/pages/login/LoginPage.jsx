import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth.js'
import { ROUTES } from '@/constants/routes.js'
import { getDemoAccess } from '@/services/authService.js'
import DemoAccessForm from './components/DemoAccessForm.jsx'

export default function LoginPage() {
  const { status, sessionExpired, login, loginDemo } = useAuth()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [demoUsers, setDemoUsers] = useState([])

  useEffect(() => {
    const controller = new AbortController()
    getDemoAccess({ signal: controller.signal })
      .then(({ enabled, users }) => setDemoUsers(enabled ? users : []))
      .catch(() => {
        // Sin respuesta: se mantiene el ingreso normal.
      })
    return () => controller.abort()
  }, [])

  const destination = location.state?.from || ROUTES.ADMIN

  if (status === 'authenticated') {
    return <Navigate to={destination} replace />
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((previous) => ({ ...previous, [name]: value }))
  }

  const submit = async (signIn) => {
    setSubmitting(true)
    setError(null)

    try {
      await signIn()
    } catch (loginError) {
      setError(loginError.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    return submit(() => login(form.email.trim(), form.password))
  }

  const handleDemoSubmit = (id) => submit(() => loginDemo(id))

  return (
    <div className="formulario-background flex min-h-screen flex-col text-slate-900">
      <img src="/barra.png" alt="" aria-hidden="true" className="block h-16 w-full object-cover sm:h-20" />
      <main className="relative z-10 mx-auto mt-6 w-full max-w-lg flex-1 px-4 pb-12 sm:mt-10">
        <section className="form-card">
          <header className="mb-6 text-center">
            <img
              src="/aquachile-logo.webp"
              alt="AquaChile"
              className="mx-auto mb-3 h-auto w-44 sm:w-52"
            />
            <h1 className="m-0 text-xl font-semibold leading-7 text-[var(--ui-color-slate)]">
              Ingreso del equipo
            </h1>
            <p className="mt-1 text-sm text-[var(--ui-color-muted)]">
              {demoUsers.length > 0
                ? 'Acceso simulado: entra con un ID de prueba. Todos los datos son ficticios.'
                : 'Ingresa con tu cuenta para gestionar las solicitudes.'}
            </p>
          </header>

          {sessionExpired && !error && (
            <output
              className="mb-6 block rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
            >
              Tu sesión venció, vuelve a ingresar.
            </output>
          )}

          {error && (
            <p
              role="alert"
              className="mb-6 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          {demoUsers.length > 0 ? (
            <DemoAccessForm users={demoUsers} submitting={submitting} onSubmit={handleDemoSubmit} />
          ) : (
            <form onSubmit={handleSubmit} aria-busy={submitting} className="flex flex-col gap-5">
              <div>
                <label htmlFor="email" className="field-label">
                  Correo
                </label>
                <input
                  id="email"
                  className="form-input"
                  type="email"
                  name="email"
                  autoComplete="username"
                  placeholder="nombre@empresa.cl"
                  value={form.email}
                  onChange={handleChange}
                  aria-invalid={Boolean(error)}
                  required
                />
              </div>

              <div>
                <label htmlFor="password" className="field-label">
                  Contraseña
                </label>
                <div className="validated-input-wrap">
                  <input
                    id="password"
                    className="form-input"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="current-password"
                    value={form.password}
                    onChange={handleChange}
                    aria-invalid={Boolean(error)}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((visible) => !visible)}
                  >
                    {showPassword ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="ui-button-primary mt-2 w-full px-4 py-3.5 text-base"
              >
                {submitting ? 'Ingresando…' : 'Ingresar'}
              </button>
            </form>
          )}
        </section>
      </main>
      <footer className="landscape-footer">
        <img src="/paisaje.webp" alt="" aria-hidden="true" className="block h-auto w-full" />
        <img src="/barra.png" alt="" aria-hidden="true" className="landscape-footer-bar" />
      </footer>
    </div>
  )
}
