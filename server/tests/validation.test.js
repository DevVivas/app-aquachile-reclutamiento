import { describe, expect, it } from 'vitest'
import { HttpError } from '../src/errors.js'
import {
  validateCandidateName,
  validateJobFamilyName,
  validateJobTitle,
} from '../src/validation.js'

function messageOf(callback) {
  try {
    callback()
  } catch (error) {
    expect(error).toBeInstanceOf(HttpError)
    expect(error.status).toBe(400)
    return error.message
  }
  return null
}

describe('validateCandidateName', () => {
  it.each(['María González Pérez', "Carla O'Higgins", 'Ana-Sofía Rojas', 'Ma. José Díaz'])(
    'acepta "%s"',
    (name) => {
      expect(validateCandidateName(name)).toBe(name)
    },
  )

  it('recorta los espacios de los extremos', () => {
    expect(validateCandidateName('  Pedro Soto  ')).toBe('Pedro Soto')
  })

  it('rechaza un nombre vacío o que no es texto', () => {
    expect(messageOf(() => validateCandidateName('   '))).toMatch(/obligatorio/)
    expect(messageOf(() => validateCandidateName(undefined))).toMatch(/obligatorio/)
  })

  it('rechaza nombres demasiado cortos o largos', () => {
    expect(messageOf(() => validateCandidateName('Ana'))).toMatch(/al menos 5/)
    expect(messageOf(() => validateCandidateName('A'.repeat(81)))).toMatch(/no puede superar 80/)
  })

  it('rechaza espacios dobles, números y símbolos', () => {
    expect(messageOf(() => validateCandidateName('Pedro  Soto'))).toMatch(/espacios dobles/)
    expect(messageOf(() => validateCandidateName('Pedro Soto 2'))).toMatch(/solo puede incluir letras/)
    expect(messageOf(() => validateCandidateName('<script>x</script>'))).toMatch(/solo puede incluir letras/)
  })
})

describe('validateJobTitle', () => {
  it.each([
    'Buzo',
    'Chef',
    'Operador Nivel 2',
    'Analista TI/QA',
    'Técnico Electro-mecánico',
    'Jefe de Planta (s)',
  ])('acepta "%s"', (title) => {
    expect(validateJobTitle(title)).toBe(title)
  })

  it('rechaza un cargo vacío, corto o largo', () => {
    expect(messageOf(() => validateJobTitle(''))).toMatch(/obligatorio/)
    expect(messageOf(() => validateJobTitle('TI'))).toMatch(/al menos 3/)
    expect(messageOf(() => validateJobTitle('A'.repeat(81)))).toMatch(/no puede superar 80/)
  })

  it('rechaza cargos que no empiezan con letra, con espacios dobles o con signos no permitidos', () => {
    expect(messageOf(() => validateJobTitle('2do Operador'))).toMatch(/comenzar con una letra/)
    expect(messageOf(() => validateJobTitle('Jefe  de Planta'))).toMatch(/espacios dobles/)
    expect(messageOf(() => validateJobTitle('Jefe <b>'))).toMatch(/solo puede incluir/)
  })
})

describe('validateJobFamilyName', () => {
  it('devuelve la familia sin espacios sobrantes', () => {
    expect(validateJobFamilyName(' Operaciones ')).toBe('Operaciones')
  })

  it('rechaza valores vacíos o excesivamente largos', () => {
    expect(messageOf(() => validateJobFamilyName(''))).toMatch(/obligatorio/)
    expect(messageOf(() => validateJobFamilyName('x'.repeat(121)))).toMatch(/no es válida/)
  })
})
