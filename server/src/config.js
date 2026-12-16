import { HttpError } from './errors.js'
import { trimCharEnd } from './text.js'

function requireEnv(name) {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(`Falta la variable de entorno obligatoria: ${name}`)
  }
  return value
}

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

for (const variable of requiredEnvironmentVariables) requireEnv(variable)

const trustProxyRaw = process.env.TRUST_PROXY ?? '1'

export const config = {
  demoAccess,
  supabaseUrl: trimCharEnd(process.env.SUPABASE_URL?.trim() ?? '', '/'),
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY,
  port: Number(process.env.PORT || 3000),
  cvBucket: process.env.CV_BUCKET || 'cvs',
  templatesBucket: process.env.TEMPLATES_BUCKET || 'plantillas',
  expedientesBucket: process.env.EXPEDIENTES_BUCKET?.trim() || 'expedientes',
  catalogBucket: process.env.CATALOG_BUCKET?.trim() || 'catalogo-cargos',
  // Si se define, Express también sirve la SPA compilada desde esa carpeta (modo Render).
  staticDir: process.env.STATIC_DIR || null,
  // Saltos de proxy confiables para calcular request.ip (0 = ninguno).
  trustProxy: /^\d+$/.test(trustProxyRaw) ? Number(trustProxyRaw) : trustProxyRaw === 'true',
  // Cookies Secure por defecto en producción; ponlo en false solo para http local.
  cookieSecure: process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === 'true'
    : isProduction,
}

export function assertProductionConfig() {
  if (isProduction && !config.cookieSecure) {
    throw new HttpError(500, 'COOKIE_SECURE no puede ser false en producción.')
  }
}
