// Testes unitários de src/modules/motoristaFoto.js
import { describe, it, expect, vi } from 'vitest'

import { normalizarFotoMotorista, loadFotoMotorista } from '@/modules/motoristaFoto'

describe('normalizarFotoMotorista', () => {
  it('retorna null para valores vazios ou inválidos', () => {
    expect(normalizarFotoMotorista(null)).toBeNull()
    expect(normalizarFotoMotorista(undefined)).toBeNull()
    expect(normalizarFotoMotorista('')).toBeNull()
    expect(normalizarFotoMotorista('   ')).toBeNull()
    expect(normalizarFotoMotorista(123)).toBeNull()
  })

  it('mantém data URI já completa (com prefixo)', () => {
    const dataUri = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    expect(normalizarFotoMotorista(dataUri)).toBe(dataUri)
  })

  it('mantém data URI com outro MIME (ex.: png)', () => {
    const dataUri = 'data:image/png;base64,iVBORw0KGgo='
    expect(normalizarFotoMotorista(dataUri)).toBe(dataUri)
  })

  it('adiciona o prefixo de data URI quando o backend devolve só o base64', () => {
    const base64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ'
    expect(normalizarFotoMotorista(base64)).toBe(`data:image/jpeg;base64,${base64}`)
  })

  it('ignora espaços em volta do base64', () => {
    const base64 = 'iVBORw0KGgo='
    expect(normalizarFotoMotorista(`  ${base64}  `)).toBe(`data:image/jpeg;base64,${base64}`)
  })

  it('mantém URLs externas (http/https) sem alteração', () => {
    const url = 'https://cdn.fetaxi.com.br/fotos/cooperado/42.jpg'
    expect(normalizarFotoMotorista(url)).toBe(url)
  })
})

describe('loadFotoMotorista', () => {
  it('retorna null sem chamar a API quando não há cooperadoId', async () => {
    const api = { get: vi.fn() }
    expect(await loadFotoMotorista(api, null)).toBeNull()
    expect(await loadFotoMotorista(api, undefined)).toBeNull()
    expect(await loadFotoMotorista(api, 0)).toBeNull()
    expect(api.get).not.toHaveBeenCalled()
  })

  it('retorna a data URI fornecida pela API', async () => {
    const api = {
      get: vi.fn().mockResolvedValue({ data: { resultado: 'data:image/png;base64,abc' } })
    }
    const foto = await loadFotoMotorista(api, 42)
    expect(api.get).toHaveBeenCalledWith('/cooperado/selfie/42')
    expect(foto).toBe('data:image/png;base64,abc')
  })

  it('normaliza base64 sem prefixo vindo da API', async () => {
    const base64 = 'iVBORw0KGgo='
    const api = {
      get: vi.fn().mockResolvedValue({ data: { resultado: base64 } })
    }
    const foto = await loadFotoMotorista(api, 7)
    expect(foto).toBe(`data:image/jpeg;base64,${base64}`)
  })

  it('retorna null (sem lançar) quando a API falha', async () => {
    const api = {
      get: vi.fn().mockRejectedValue(new Error('network'))
    }
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const foto = await loadFotoMotorista(api, 42)
    expect(foto).toBeNull()
    expect(consoleError).toHaveBeenCalled()
    consoleError.mockRestore()
  })
})
