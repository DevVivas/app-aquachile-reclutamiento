import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CarpetaPostulacionPage from './CarpetaPostulacionPage.jsx'
import FormularioPage from '@/pages/formulario/FormularioPage.jsx'
import * as carpetaService from '@/services/carpetaService.js'
import * as evaluacionesService from '@/services/evaluacionesService.js'

vi.mock('@/services/carpetaService.js', () => ({
  getCarpetaBySolicitud: vi.fn(),
  getCvSignedUrl: vi.fn(),
  getDocumentoSignedUrl: vi.fn(),
  uploadDocumentoCarpeta: vi.fn(),
}))

vi.mock('@/services/evaluacionesService.js', () => ({
  iniciarEvaluacion: vi.fn(),
}))

const SOLICITUD_ID = '55555555-5555-4555-8555-555555555555'

const MOCK_FOLDER_DATA = {
  solicitudId: SOLICITUD_ID,
  cargo: 'Buzo Intermedio Centro de Cultivo',
  familiaCargo: 'Operaciones y Logística',
  estado: 'Pendiente',
  fechaSolicitud: '2026-12-16T10:00:00Z',
  candidato: {
    id: '66666666-6666-4666-8666-666666666666',
    nombre: 'Rodrigo Alejandro Muñoz',
  },
  oferta: {
    id: '11111111-1111-4111-8111-111111111111',
    cargo: 'Buzo Intermedio Centro de Cultivo',
    ubicacion: 'Quellón, Chiloé',
    modalidad: 'Turnos / Faena',
  },
  carpeta: {
    id: '77777777-7777-4777-8777-777777777777',
    codigoUnico: 'AQ-2026-55555555',
    nombreCarpeta: 'Rodrigo Alejandro Muñoz [AQ-2026-55555555]',
    createdAt: '2026-12-16T10:00:00Z',
  },
  documentos: [
    {
      id: '88888888-8888-4888-8888-888888888888',
      tipo: 'cv',
      nombreArchivo: 'cv-rodrigo-munoz.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 245000,
      autorizacionTranscripcion: false,
      createdAt: '2026-12-16T10:00:00Z',
    },
  ],
}

describe('Carpeta privada de CV y documentos de evaluación (v2)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    carpetaService.getCarpetaBySolicitud.mockResolvedValue(MOCK_FOLDER_DATA)
    carpetaService.getCvSignedUrl.mockResolvedValue({
      signedUrl: 'https://storage.supabase.co/signed/cv-rodrigo.pdf?token=abc',
      expiresInSeconds: 60,
    })
    carpetaService.getDocumentoSignedUrl.mockResolvedValue({
      signedUrl: 'https://storage.supabase.co/signed/doc.pdf?token=xyz',
      expiresInSeconds: 60,
    })
  })

  it('muestra el código único de carpeta al crear una postulación', async () => {
    const user = userEvent.setup()
    HTMLDialogElement.prototype.showModal = vi.fn(function showModal() {
      this.open = true
    })
    HTMLDialogElement.prototype.close = vi.fn(function close() {
      this.open = false
    })

    evaluacionesService.iniciarEvaluacion.mockResolvedValue({
      id: SOLICITUD_ID,
      folderCode: 'AQ-2026-55555555',
      folderName: 'Rodrigo Alejandro Muñoz [AQ-2026-55555555]',
    })

    render(
      <MemoryRouter initialEntries={['/postular']}>
        <Routes>
          <Route path="/postular" element={<FormularioPage />} />
        </Routes>
      </MemoryRouter>,
    )

    await user.type(
      screen.getByLabelText(/Nombre completo del candidato/i),
      'rodrigo alejandro muñoz',
    )
    await user.selectOptions(screen.getByLabelText(/Familia del cargo/i), 'Operaciones y Logística')
    await user.type(screen.getByLabelText(/Nombre del cargo/i), 'Buzo Intermedio')

    const cvFile = new File(['%PDF-1.4 contenido'], 'cv-rodrigo.pdf', { type: 'application/pdf' })
    await user.upload(screen.getByLabelText(/Curriculum Vitae/i), cvFile)
    await user.click(screen.getByRole('button', { name: /Iniciar evaluación/i }))

    expect(
      await screen.findByText(/Código de carpeta privada: AQ-2026-55555555/i),
    ).toBeInTheDocument()
  })

  it('descarga el CV con enlace temporal y sube informe psicolaboral y notas con autorización', async () => {
    const user = userEvent.setup()
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    carpetaService.uploadDocumentoCarpeta
      .mockResolvedValueOnce({
        id: '99999999-9999-4999-8999-999999999999',
        tipo: 'informe_psicolaboral',
        nombreArchivo: 'informe-psicolaboral-rodrigo.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 180000,
        autorizacionTranscripcion: false,
        createdAt: '2026-12-16T11:00:00Z',
      })
      .mockResolvedValueOnce({
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        tipo: 'notas_entrevista',
        nombreArchivo: 'notas-entrevista-rodrigo.txt',
        mimeType: 'text/plain',
        sizeBytes: 4200,
        autorizacionTranscripcion: true,
        createdAt: '2026-12-16T11:05:00Z',
      })

    render(
      <MemoryRouter initialEntries={[`/admin/solicitudes/${SOLICITUD_ID}/carpeta`]}>
        <Routes>
          <Route path="/admin/solicitudes/:id/carpeta" element={<CarpetaPostulacionPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Rodrigo Alejandro Muñoz [AQ-2026-55555555]',
      }),
    ).toBeInTheDocument()

    // Descarga temporal de CV
    await user.click(screen.getByRole('button', { name: /Descargar CV \(enlace temporal\)/i }))
    await waitFor(() => {
      expect(carpetaService.getCvSignedUrl).toHaveBeenCalledWith(SOLICITUD_ID)
      expect(openSpy).toHaveBeenCalledWith(
        'https://storage.supabase.co/signed/cv-rodrigo.pdf?token=abc',
        '_blank',
        'noopener,noreferrer',
      )
    })

    // Subida de informe psicolaboral
    const reportFile = new File(['%PDF-1.4 informe'], 'informe-psicolaboral-rodrigo.pdf', {
      type: 'application/pdf',
    })
    await user.upload(screen.getByLabelText(/Archivo de informe psicolaboral/i), reportFile)
    await user.click(screen.getByRole('button', { name: /Subir informe psicolaboral/i }))

    expect(await screen.findByText('informe-psicolaboral-rodrigo.pdf')).toBeInTheDocument()

    // Intento de subir notas sin autorización debe mostrar error
    const notesFile = new File(['Notas entrevista técnica'], 'notas-entrevista-rodrigo.txt', {
      type: 'text/plain',
    })
    await user.upload(screen.getByLabelText(/Archivo de notas o transcripción/i), notesFile)
    await user.click(screen.getByRole('button', { name: /Subir notas de entrevista/i }))

    expect(
      await screen.findByText(/Debes confirmar la autorización del postulante/i),
    ).toBeInTheDocument()
    expect(carpetaService.uploadDocumentoCarpeta).toHaveBeenCalledTimes(1)

    // Marcando autorización se permite subir
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: /Subir notas de entrevista/i }))

    expect(await screen.findByText('notas-entrevista-rodrigo.txt')).toBeInTheDocument()
    expect(carpetaService.uploadDocumentoCarpeta).toHaveBeenLastCalledWith(SOLICITUD_ID, {
      tipo: 'notas_entrevista',
      archivo: notesFile,
      autorizacionTranscripcion: true,
    })

    openSpy.mockRestore()
  })
})
