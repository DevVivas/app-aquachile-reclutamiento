import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    // Variables ficticias: las pruebas nunca usan credenciales ni servicios reales.
    env: {
      NODE_ENV: 'test',
      SUPABASE_URL: 'http://supabase.test',
      SUPABASE_SERVICE_ROLE_KEY: 'service-role-key-de-prueba',
      SUPABASE_ANON_KEY: 'anon-key-de-prueba',
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.js'],
      exclude: ['src/index.js'],
      reporter: ['text', 'html', 'lcov'],
    },
  },
})
