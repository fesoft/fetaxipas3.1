import { describe, it, expect } from 'vitest'
import { extrairTokens } from './auth-tokens.js'

describe('extrairTokens', () => {
  it('lê a resposta em snake_case da apiCli3', () => {
    expect(extrairTokens({ token: 'acesso-1', refresh_token: 'refresh-1' })).toEqual({
      accessToken: 'acesso-1',
      refreshToken: 'refresh-1'
    })
  })

  it('lê a resposta em camelCase da api3', () => {
    expect(extrairTokens({ accessToken: 'acesso-1', refreshToken: 'refresh-1' })).toEqual({
      accessToken: 'acesso-1',
      refreshToken: 'refresh-1'
    })
  })

  it('devolve null quando a resposta não traz tokens', () => {
    expect(extrairTokens({ success: true })).toEqual({
      accessToken: null,
      refreshToken: null
    })
  })
})
