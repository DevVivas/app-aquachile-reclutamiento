import { HttpError } from './errors.js'

function requireEnv(name) {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(`Falta la variable de entorno obligatoria: ${name}`)
  }
  return value
}

function parseTrustProxy(raw) {
  if (raw === undefined || raw === '') return 1
  if (raw === 'true') return true
  if (raw === 'false') return false
  const parsed = Number(raw)
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 1
}

const isProduction = process.env.NODE_ENV === 'production'

export const config = {
  port: Number(process.env.PORT) || 3000,
  supabaseUrl: requireEnv('SUPABASE_URL'),
  supabaseServiceRoleKey: requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
  supabaseAnonKey: requireEnv('SUPABASE_ANON_KEY'),
  cvBucket: process.env.CV_BUCKET?.trim() || 'cvs',
  templatesBucket: process.env.TEMPLATES_BUCKET?.trim() || 'plantillas',
  expedientesBucket: process.env.EXPEDIENTES_BUCKET?.trim() || 'expedientes',
  catalogBucket: process.env.CATALOG_BUCKET?.trim() || 'catalogo-cargos',
  staticDir: process.env.STATIC_DIR?.trim() || '',
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  cookieSecure: process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === 'true'
    : isProduction,
}

export function assertProductionConfig() {
  if (isProduction && !config.cookieSecure) {
    throw new HttpError(500, 'COOKIE_SECURE no puede ser false en producción.')
  }
}
