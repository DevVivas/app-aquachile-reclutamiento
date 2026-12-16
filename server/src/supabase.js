import { createClient } from '@supabase/supabase-js'
import { config } from './config.js'

// Con acceso simulado no hay cliente: ninguna ruta de la demo llega a Supabase.
export const supabase = config.demoAccess
  ? null
  : createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
