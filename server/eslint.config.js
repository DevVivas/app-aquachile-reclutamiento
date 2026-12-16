import js from '@eslint/js'
import globals from 'globals'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['coverage']),
  {
<<<<<<< HEAD
    files: ['src/**/*.js', 'tests/**/*.js'],
=======
    files: ['src/**/*.js', 'test/**/*.js'],
>>>>>>> a2b987ac4ed6d1e639692c07f54f76a1d76f62ce
    extends: [js.configs.recommended],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
])
