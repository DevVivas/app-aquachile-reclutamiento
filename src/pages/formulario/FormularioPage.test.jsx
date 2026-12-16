import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import FormularioPage from './FormularioPage.jsx'
import { iniciarEvaluacion } from '@/services/evaluacionesService.js'

vi.mock('@/services/evaluacionesService.js', () => ({
  iniciarEvaluacion: vi.fn(),
}))

// jsdom no implementa <dialog>.showModal(); se simula lo mínimo.
beforeEach(() => {
  vi.clearAllMocks()
  HTMLDialogElement.prototype.showModal = vi.fn(function showModal() {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn(function close() {
    this.removeAttribute('open')
  })
})

const pdf = () => new File(['%PDF-1.4 cv'], 'cv.pdf', { type: 'application/pdf' })

async function fillValidForm(user) {
  await user.type(screen.getByLabelText(/nombre completo/i), 'maría gonzález pérez')
  await user.selectOptions(screen.getByLabelText(/familia del cargo/i), 'Comercial y Ventas')
  await user.type(screen.getByLabelText(/nombre del cargo/i), 'Buzo')
  await user.upload(screen.getByLabelText(/^curriculum vitae/i), pdf())
}

describe('FormularioPage', () => {
  it('muestra un error junto a cada campo vacío al intentar enviar', async () => {
    const user = userEvent.setup()
    render(<FormularioPage />)

    await user.click(screen.getByRole('button', { name: /iniciar evaluación/i }))

    expect(screen.getByText(/el nombre debe tener al menos 5/i)).toBeInTheDocument()
    expect(screen.getByText(/selecciona la familia del cargo/i)).toBeInTheDocument()
    expect(screen.getByText(/el cargo debe tener al menos 3/i)).toBeInTheDocument()
    expect(screen.getByText(/adjunta el cv del candidato/i)).toBeInTheDocument()
    expect(iniciarEvaluacion).not.toHaveBeenCalled()
  })

  it('capitaliza el nombre mientras se escribe', async () => {
    const user = userEvent.setup()
    render(<FormularioPage />)

    await user.type(screen.getByLabelText(/nombre completo/i), 'maría gonzález')

    expect(screen.getByLabelText(/nombre completo/i)).toHaveValue('María González')
  })

  it('acepta cargos cortos como "Buzo"', async () => {
    const user = userEvent.setup()
    render(<FormularioPage />)

    await user.type(screen.getByLabelText(/nombre del cargo/i), 'Buzo')
    await user.tab()

    expect(screen.queryByText(/el cargo debe tener al menos/i)).not.toBeInTheDocument()
  })

  it('rechaza un CV con formato no permitido sin enviarlo', async () => {
    const user = userEvent.setup({ applyAccept: false })
    render(<FormularioPage />)

    await user.upload(
      screen.getByLabelText(/^curriculum vitae/i),
      new File(['MZ'], 'virus.exe', { type: 'application/octet-stream' }),
    )

    expect(screen.getByText(/el cv debe ser un archivo pdf, doc o docx/i)).toBeInTheDocument()
  })

  it('rechaza un CV de más de 10 MB', async () => {
    const user = userEvent.setup()
    render(<FormularioPage />)
    const grande = new File(['x'], 'cv.pdf', { type: 'application/pdf' })
    Object.defineProperty(grande, 'size', { value: 11 * 1024 * 1024 })

    await user.upload(screen.getByLabelText(/^curriculum vitae/i), grande)

    expect(screen.getByText(/no puede superar los 10 mb/i)).toBeInTheDocument()
  })

  it('envía la solicitud y muestra la confirmación', async () => {
    iniciarEvaluacion.mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<FormularioPage />)

    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /iniciar evaluación/i }))

    await waitFor(() => expect(iniciarEvaluacion).toHaveBeenCalledTimes(1))
    expect(iniciarEvaluacion.mock.calls[0][0]).toMatchObject({
      candidateName: 'María González Pérez',
      jobTitle: 'Buzo',
    })
    expect(await screen.findByText(/tu solicitud se ha enviado correctamente/i)).toBeInTheDocument()
  })

  it('muestra el mensaje de error que devuelve el servidor', async () => {
    iniciarEvaluacion.mockRejectedValue(
      new Error('Demasiadas solicitudes desde esta red. Intenta nuevamente más tarde.'),
    )
    const user = userEvent.setup()
    render(<FormularioPage />)

    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /iniciar evaluación/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/demasiadas solicitudes/i)
    expect(screen.getByRole('dialog', { hidden: true })).not.toHaveAttribute('open')
  })
})
