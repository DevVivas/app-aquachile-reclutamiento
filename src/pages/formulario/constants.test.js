import { describe, expect, it } from 'vitest'
import {
  capitalizeJobTitle,
  capitalizeName,
  MAX_CV_BYTES,
  validateCandidateName,
  validateCvFile,
  validateJobFamily,
  validateJobTitle,
} from './constants.js'

function fakeFile(name, size = 1024) {
  return { name, size }
}

describe('validateCandidateName', () => {
  it.each(['María González Pérez', "Carla O'Higgins", 'Ana-Sofía Rojas', 'Ma. José Díaz'])(
    'acepta "%s"',
    (name) => {
      expect(validateCandidateName(name)).toBe('')
    },
  )

  it('rechaza nombres cortos y largos', () => {
    expect(validateCandidateName('Ana')).toMatch(/al menos 5/)
    expect(validateCandidateName('A'.repeat(81))).toMatch(/no puede superar 80/)
  })

  it('rechaza espacios dobles, números y símbolos', () => {
    expect(validateCandidateName('Pedro  Soto')).toMatch(/espacios dobles/)
    expect(validateCandidateName('Pedro Soto 2')).toMatch(/solo letras/)
    expect(validateCandidateName('Pedro <Soto>')).toMatch(/solo letras/)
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
  ])('acepta el cargo real "%s"', (title) => {
    expect(validateJobTitle(title)).toBe('')
  })

  it('rechaza cargos cortos y largos', () => {
    expect(validateJobTitle('TI')).toMatch(/al menos 3/)
    expect(validateJobTitle('A'.repeat(81))).toMatch(/no puede superar 80/)
  })

  it('rechaza cargos mal formados', () => {
    expect(validateJobTitle('2do Operador')).toMatch(/comenzar con una letra/)
    expect(validateJobTitle('Jefe  de Planta')).toMatch(/espacios dobles/)
    expect(validateJobTitle('Jefe <b>')).toMatch(/solo puede incluir/)
  })
})

describe('validateJobFamily', () => {
  it('exige seleccionar una familia', () => {
    expect(validateJobFamily('')).toMatch(/Selecciona/)
    expect(validateJobFamily('Operaciones')).toBe('')
  })
})

describe('validateCvFile', () => {
  it('exige adjuntar un archivo', () => {
    expect(validateCvFile(null)).toMatch(/Adjunta el CV/)
  })

  it.each(['cv.pdf', 'cv.doc', 'CV Final.DOCX'])('acepta %s', (name) => {
    expect(validateCvFile(fakeFile(name))).toBe('')
  })

  it('rechaza extensiones no permitidas o sin extensión', () => {
    expect(validateCvFile(fakeFile('cv.exe'))).toMatch(/PDF, DOC o DOCX/)
    expect(validateCvFile(fakeFile('curriculum'))).toMatch(/PDF, DOC o DOCX/)
  })

  it('rechaza archivos vacíos o de más de 10 MB', () => {
    expect(validateCvFile(fakeFile('cv.pdf', 0))).toMatch(/vacío/)
    expect(validateCvFile(fakeFile('cv.pdf', MAX_CV_BYTES + 1))).toMatch(/10 MB/)
    expect(validateCvFile(fakeFile('cv.pdf', MAX_CV_BYTES))).toBe('')
  })
})

describe('capitalización', () => {
  it('capitaliza cada palabra del nombre', () => {
    expect(capitalizeName('maría o’higgins-pérez')).toBe('María O’Higgins-Pérez')
  })

  it('capitaliza solo la primera letra del cargo', () => {
    expect(capitalizeJobTitle('jefe de planta')).toBe('Jefe de planta')
  })
})
