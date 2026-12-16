import { useState } from 'react'
import { ROLE_LABELS } from '@/constants/roles.js'

/** Ingreso con un ID de prueba. Solo aparece si el servidor tiene DEMO_ACCESS=true. */
export default function DemoAccessForm({ users, submitting, onSubmit }) {
  const [id, setId] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    onSubmit(id.trim())
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={submitting} className="flex flex-col gap-6">
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label">Elige un rol</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {users.map((user) => (
            <button
              key={user.id}
              type="button"
              aria-pressed={id === user.id}
              onClick={() => setId(user.id)}
              className={`rounded-md border px-3.5 py-2.5 text-left ${
                id === user.id
                  ? 'border-[var(--ui-color-primary)] bg-orange-50'
                  : 'border-[var(--ui-color-border)] bg-white hover:bg-slate-50'
              }`}
            >
              <span className="block text-sm font-semibold">{ROLE_LABELS[user.rol] ?? user.rol}</span>
              <span className="block text-xs text-[var(--ui-color-muted)]">
                {user.nombre} · {user.id}
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="demoId" className="field-label">
          ID de prueba
        </label>
        <input
          id="demoId"
          className="form-input"
          name="demoId"
          autoComplete="off"
          placeholder="Ej. ADM-001"
          value={id}
          onChange={(event) => setId(event.target.value)}
          required
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="ui-button-primary w-full px-4 py-3.5 text-base"
      >
        {submitting ? 'Ingresando…' : 'Ingresar'}
      </button>
    </form>
  )
}
