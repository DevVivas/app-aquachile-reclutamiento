// Verifica los primeros bytes reales del archivo para no depender solo
// de la extensión o del Content-Type que envía el navegador.
const PDF_SIGNATURE = Buffer.from('%PDF-')
const OLE2_SIGNATURE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
const ZIP_SIGNATURE = Buffer.from([0x50, 0x4b, 0x03, 0x04])

function isProbableUtf8Text(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return false
  const sample = buffer.subarray(0, Math.min(buffer.length, 4096))
  for (const byte of sample) {
    // Rechaza bytes NUL típicos de binarios
    if (byte === 0x00) return false
  }
  return true
}

export function hasValidSignature(extension, buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false

  if (extension === '.pdf') {
    return buffer.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE)
  }
  if (extension === '.doc') {
    return buffer.length >= 8 && buffer.subarray(0, OLE2_SIGNATURE.length).equals(OLE2_SIGNATURE)
  }
  if (extension === '.docx') {
    return buffer.subarray(0, ZIP_SIGNATURE.length).equals(ZIP_SIGNATURE)
  }
  if (extension === '.txt') {
    return isProbableUtf8Text(buffer)
  }
  return false
}
