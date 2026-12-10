// Testes de src/modules/auth-refresh.js
//
// Regra coberta: somente rejeição explícita do servidor (401/403/419) ou a
// ausência do refresh token local encerram a sessão. Falha de rede, timeout e
// 5xx são transitórios e mantêm o usuário logado.
import { describe, it, expect, vi } from 'vitest'
import {
  createAuthRefresh,
  isSessionInvalid,
  REFRESH_COOLDOWN_MS,
  REFRESH_TIMEOUT_MS
} from './auth-refresh.js'

const responseError = (status) => Object.assign(new Error(`HTTP ${status}`), {
  response: { status }
})

const networkError = () => Object.assign(new Error('Network Error'), {
  code: 'ERR_NETWORK'
})

function setup ({ postImpl, refreshToken = 'refresh-1' } = {}) {
  const state = { accessToken: 'access-antigo', refreshToken }
  let clock = 1_000_000

  const post = vi.fn(postImpl || (async () => ({
    data: { accessToken: 'access-novo', refreshToken: 'refresh-2' }
  })))

  const refresh = createAuthRefresh({
    tipo: 'passageiro',
    post,
    getRefreshToken: () => state.refreshToken,
    setTokens: ({ accessToken, refreshToken: next }) => {
      state.accessToken = accessToken
      state.refreshToken = next
    },
    now: () => clock
  })

  return {
    refresh,
    post,
    state,
    advance: (ms) => { clock += ms }
  }
}

describe('isSessionInvalid', () => {
  it('reconhece rejeição de autenticação do servidor', () => {
    expect(isSessionInvalid(responseError(401))).toBe(true)
    expect(isSessionInvalid(responseError(403))).toBe(true)
    expect(isSessionInvalid(responseError(419))).toBe(true)
  })

  it('trata erro de rede, timeout e 5xx como transitórios', () => {
    expect(isSessionInvalid(networkError())).toBe(false)
    expect(isSessionInvalid(responseError(500))).toBe(false)
    expect(isSessionInvalid(undefined)).toBe(false)
  })
})

describe('createAuthRefresh', () => {
  it('envia refresh_token e grava os novos tokens (camelCase)', async () => {
    const { refresh, post, state } = setup()

    await expect(refresh.refreshTokens()).resolves.toBe('access-novo')

    expect(post).toHaveBeenCalledWith({
      tipo: 'passageiro',
      refresh_token: 'refresh-1'
    })
    expect(state.accessToken).toBe('access-novo')
    expect(state.refreshToken).toBe('refresh-2')
  })

  it('aceita a resposta em snake_case da apiCli3', async () => {
    const { refresh, state } = setup({
      postImpl: async () => ({ data: { token: 'access-novo', refresh_token: 'refresh-2' } })
    })

    await expect(refresh.refreshTokens()).resolves.toBe('access-novo')
    expect(state.accessToken).toBe('access-novo')
    expect(state.refreshToken).toBe('refresh-2')
  })

  it('mantém o refresh token atual quando o servidor não devolve um novo', async () => {
    const { refresh, state } = setup({
      postImpl: async () => ({ data: { accessToken: 'access-novo' } })
    })

    await refresh.refreshTokens()

    expect(state.accessToken).toBe('access-novo')
    expect(state.refreshToken).toBe('refresh-1')
  })

  it('falha de rede mantém a sessão e ativa o cooldown', async () => {
    const { refresh, post, state, advance } = setup({
      postImpl: async () => { throw networkError() }
    })

    await expect(refresh.refreshTokens()).rejects.toMatchObject({ code: 'ERR_NETWORK' })
    expect(state.refreshToken).toBe('refresh-1')
    expect(refresh.inCooldown()).toBe(true)

    await expect(refresh.refreshTokens()).rejects.toThrow(/falha recente/i)
    expect(post).toHaveBeenCalledTimes(1)

    advance(REFRESH_COOLDOWN_MS + 1)
    await expect(refresh.refreshTokens()).rejects.toMatchObject({ code: 'ERR_NETWORK' })
    expect(post).toHaveBeenCalledTimes(2)
  })

  it('erro 500 é transitório; 401 encerra a sessão', async () => {
    const serverError = setup({ postImpl: async () => { throw responseError(500) } })
    await expect(serverError.refresh.refreshTokens()).rejects.toMatchObject({ response: { status: 500 } })
    expect(serverError.refresh.inCooldown()).toBe(true)

    const unauthorized = setup({ postImpl: async () => { throw responseError(401) } })
    await expect(unauthorized.refresh.refreshTokens()).rejects.toMatchObject({ response: { status: 401 } })
    expect(unauthorized.refresh.inCooldown()).toBe(false)
  })

  it('sem refresh token local a sessão é inválida e o servidor não é chamado', async () => {
    const { refresh, post } = setup({ refreshToken: null })

    await expect(refresh.refreshTokens()).rejects.toMatchObject({ sessionInvalid: true })
    expect(post).not.toHaveBeenCalled()
  })

  it('resposta sem token de acesso é transitória', async () => {
    const { refresh, state } = setup({ postImpl: async () => ({ data: { success: true } }) })

    await expect(refresh.refreshTokens()).rejects.toThrow(/sem token de acesso/i)
    expect(state.accessToken).toBe('access-antigo')
    expect(refresh.inCooldown()).toBe(true)
  })

  it('chamadas concorrentes compartilham uma única requisição', async () => {
    let resolvePost
    const pending = new Promise((resolve) => { resolvePost = resolve })
    const { refresh, post } = setup({ postImpl: () => pending })

    const first = refresh.refreshTokens()
    const second = refresh.refreshTokens()
    expect(post).toHaveBeenCalledTimes(1)

    resolvePost({ data: { accessToken: 'access-novo', refreshToken: 'refresh-2' } })
    await expect(Promise.all([first, second])).resolves.toEqual(['access-novo', 'access-novo'])
  })

  it('timeout do transporte configurado em 15s', () => {
    expect(REFRESH_TIMEOUT_MS).toBe(15000)
  })
})
