import { describe, it, expect } from 'vitest'
import { getApiErrorMessage, isHttpStatus } from './api-error.js'

describe('modules/api-error', () => {
  it('prioriza data.msg', () => {
    const error = { response: { status: 400, data: { success: false, msg: 'Campo obrigatório' } } }
    expect(getApiErrorMessage(error)).toBe('Campo obrigatório')
  })

  it('aceita data.message e data.error', () => {
    expect(getApiErrorMessage({ response: { data: { message: 'Link expirado' } } })).toBe('Link expirado')
    expect(getApiErrorMessage({ response: { data: { error: 'Token inválido' } } })).toBe('Token inválido')
  })

  it('aceita corpo texto', () => {
    expect(getApiErrorMessage({ response: { data: 'ROTA NAO PERMITIDA' } })).toBe('ROTA NAO PERMITIDA')
  })

  it('trata falha de rede', () => {
    expect(getApiErrorMessage({ message: 'Network Error' })).toMatch(/conexão/i)
  })

  it('usa fallback quando não há mensagem', () => {
    expect(getApiErrorMessage({ response: { data: {} } }, 'Falha')).toBe('Falha')
    expect(getApiErrorMessage(null, 'Falha')).toBe('Falha')
  })

  it('compara um ou vários status', () => {
    const error = { response: { status: 409 } }
    expect(isHttpStatus(error, 409)).toBe(true)
    expect(isHttpStatus(error, [400, 409])).toBe(true)
    expect(isHttpStatus(error, 404)).toBe(false)
    expect(isHttpStatus({}, 409)).toBe(false)
  })
})
