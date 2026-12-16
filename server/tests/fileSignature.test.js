import { describe, expect, it } from 'vitest'
import { hasValidSignature } from '../src/fileSignature.js'

describe('hasValidSignature', () => {
  it('acepta un PDF con su marcador', () => {
    expect(hasValidSignature('.pdf', Buffer.from('%PDF-1.7 contenido'))).toBe(true)
  })

  it('acepta un DOCX (ZIP) y un DOC (OLE)', () => {
    expect(hasValidSignature('.docx', Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00]))).toBe(true)
    expect(
      hasValidSignature('.doc', Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])),
    ).toBe(true)
  })

  it('rechaza archivos cuyo contenido no corresponde a la extensión', () => {
    expect(hasValidSignature('.pdf', Buffer.from('texto plano'))).toBe(false)
    expect(hasValidSignature('.docx', Buffer.from('%PDF-1.7'))).toBe(false)
    expect(hasValidSignature('.doc', Buffer.from('%PDF-1.7'))).toBe(false)
  })

  it('rechaza buffers vacíos y extensiones desconocidas', () => {
    expect(hasValidSignature('.pdf', Buffer.alloc(0))).toBe(false)
    expect(hasValidSignature('.pdf', undefined)).toBe(false)
    expect(hasValidSignature('.exe', Buffer.from('MZ'))).toBe(false)
  })
})
