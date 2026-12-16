import { HttpError } from './errors.js'

function requireEnv(name) {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(`Falta la variable de entorno obligatoria: ${name}`)
  }
  return value
}

<<<<<<< HEAD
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
=======
const isProduction = process.env.NODE_ENV === 'production'
const demoAccess = process.env.DEMO_ACCESS === 'true'

// El acceso simulado permite entrar sin contraseña: nunca debe quedar activo en producción.
if (demoAccess && isProduction) {
  throw new Error('DEMO_ACCESS no se puede activar en producción')
}

// Con acceso simulado la API usa datos ficticios y no se conecta a Supabase.
const requiredEnvironmentVariables = demoAccess
  ? []
  : ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_ANON_KEY']

for (const variable of requiredEnvironmentVariables) {
  if (!process.env[variable]) {
    throw new Error(`Falta la variable de entorno ${variable}`)
  }
}

const trustProxyRaw = process.env.TRUST_PROXY ?? '1'

export const config = {
  demoAccess,
  supabaseUrl: process.env.SUPABASE_URL?.replace(/\/+$/, ''),
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY,
  port: Number(process.env.PORT || 3000),
  cvBucket: process.env.CV_BUCKET || 'cvs',
  templatesBucket: process.env.TEMPLATES_BUCKET || 'plantillas',
  // Si se define, Express también sirve la SPA compilada desde esa carpeta (modo Render).
  staticDir: process.env.STATIC_DIR || null,
  // Saltos de proxy confiables para calcular request.ip (0 = ninguno).
  trustProxy: /^\d+$/.test(trustProxyRaw) ? Number(trustProxyRaw) : trustProxyRaw === 'true',
  // Cookies Secure por defecto en producción; ponlo en false solo para http local.
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
  cookieSecure: process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === 'true'
    : isProduction,
}

export function assertProductionConfig() {
  if (isProduction && !config.cookieSecure) {
    throw new HttpError(500, 'COOKIE_SECURE no puede ser false en producción.')
  }
}
