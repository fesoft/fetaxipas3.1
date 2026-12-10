// @vitest-environment jsdom
// Testes de src/boot/axios.js
//
// Garante que o access token do auth-store é enviado no header Authorization
// (sem ele a apiCli3 responde 401) e que a renovação em 401 refaz a requisição
// com o token renovado.
import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest'

const { storeMock, refreshTokensMock } = vi.hoisted(() => ({
  storeMock: {
    isAuth: false,
    accessToken: null,
    refreshToken: null,
    logout: vi.fn()
  },
  refreshTokensMock: vi.fn()
}))

vi.mock('@/stores/auth-store', () => ({
  useAuthStore: () => storeMock
}))

vi.mock('@/modules/auth-refresh', () => ({
  createAuthRefresh: () => ({ refreshTokens: refreshTokensMock }),
  isSessionInvalid: () => false,
  REFRESH_TIMEOUT_MS: 15000
}))

let api

const okResponse = (config) => ({
  data: {},
  status: 200,
  statusText: 'OK',
  headers: {},
  config
})

const unauthorizedError = (config) => {
  const error = new Error('Request failed with status code 401')
  error.config = config
  error.response = { status: 401, data: {}, headers: {}, config }
  return error
}

beforeAll(async () => {
  ({ api } = await import('@/boot/axios'))
})

beforeEach(() => {
  storeMock.isAuth = false
  storeMock.accessToken = null
  storeMock.refreshToken = null
  storeMock.logout.mockReset()
  refreshTokensMock.mockReset()
})

describe('boot/axios', () => {
  it('envia Authorization: Bearer com o accessToken do auth-store', async () => {
    storeMock.accessToken = 'acesso-1'
    let capturado

    api.defaults.adapter = async (config) => {
      capturado = config
      return okResponse(config)
    }

    await api.get('/protegido')

    expect(capturado.headers.Authorization).toBe('Bearer acesso-1')
  })

  it('não envia Authorization quando não há accessToken', async () => {
    let capturado

    api.defaults.adapter = async (config) => {
      capturado = config
      return okResponse(config)
    }

    await api.get('/publico')

    expect(capturado.headers.Authorization).toBeUndefined()
  })

  it('em 401 renova o token e refaz a requisição com o novo accessToken', async () => {
    storeMock.accessToken = 'acesso-antigo'
    storeMock.refreshToken = 'refresh-1'
    refreshTokensMock.mockImplementation(async () => {
      storeMock.accessToken = 'acesso-novo'
      storeMock.refreshToken = 'refresh-2'
      return 'acesso-novo'
    })

    let chamadas = 0
    let authorizationNaRetentativa

    api.defaults.adapter = async (config) => {
      chamadas += 1
      if (chamadas === 1) throw unauthorizedError(config)

      authorizationNaRetentativa = config.headers.Authorization
      return okResponse(config)
    }

    await api.get('/protegido')

    expect(refreshTokensMock).toHaveBeenCalledTimes(1)
    expect(chamadas).toBe(2)
    expect(authorizationNaRetentativa).toBe('Bearer acesso-novo')
  })

  it('não tenta renovar duas vezes a mesma requisição', async () => {
    storeMock.accessToken = 'acesso-antigo'
    refreshTokensMock.mockRejectedValue(new Error('falha transitória'))

    let chamadas = 0
    api.defaults.adapter = async (config) => {
      chamadas += 1
      throw unauthorizedError(config)
    }

    await expect(api.get('/protegido')).rejects.toBeTruthy()

    expect(chamadas).toBe(1)
    expect(refreshTokensMock).toHaveBeenCalledTimes(1)
  })
})
