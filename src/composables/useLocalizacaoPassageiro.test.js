// Testes unitários de src/composables/useLocalizacaoPassageiro.js
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { effectScope } from 'vue'

import { useLocalizacaoPassageiro } from '@/composables/useLocalizacaoPassageiro'

const POSICAO = {
  coords: { latitude: -12.7172608, longitude: -38.330843, accuracy: 12 }
}

let sucessoWatch = null
let erroWatch = null
let geolocation

const criarEscopo = () => {
  const escopo = effectScope()
  const api = escopo.run(() => useLocalizacaoPassageiro())
  return { escopo, api }
}

beforeEach(() => {
  sucessoWatch = null
  erroWatch = null
  geolocation = {
    watchPosition: vi.fn((sucesso, erro) => {
      sucessoWatch = sucesso
      erroWatch = erro
      return 42
    }),
    clearWatch: vi.fn(),
    getCurrentPosition: vi.fn((sucesso) => sucesso(POSICAO))
  }

  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: geolocation
  })
})

afterEach(() => {
  delete navigator.geolocation
})

describe('useLocalizacaoPassageiro', () => {
  it('abre um único watch compartilhado entre os consumidores', () => {
    const primeiro = criarEscopo()
    const segundo = criarEscopo()

    expect(geolocation.watchPosition).toHaveBeenCalledTimes(1)

    segundo.escopo.stop()
    expect(geolocation.clearWatch).not.toHaveBeenCalled()

    primeiro.escopo.stop()
    expect(geolocation.clearWatch).toHaveBeenCalledWith(42)
  })

  it('expõe a posição atualizada e a precisão', () => {
    const { escopo, api } = criarEscopo()

    sucessoWatch(POSICAO)

    expect(api.posicao.value).toEqual({ lat: POSICAO.coords.latitude, lng: POSICAO.coords.longitude, precisao: 12 })
    expect(api.temPosicao.value).toBe(true)
    expect(api.erro.value).toBe('')
    expect(api.carregando.value).toBe(false)

    escopo.stop()
  })

  it('traduz a permissão negada e encerra o watch', () => {
    const { escopo, api } = criarEscopo()

    erroWatch({ code: 1 })

    expect(api.erro.value).toBe('Permita o acesso à localização para ver a rota até você.')
    expect(api.posicao.value).toBeNull()
    expect(geolocation.clearWatch).toHaveBeenCalledWith(42)

    escopo.stop()
  })

  it('solicita a localização avulsa para permitir nova tentativa', () => {
    const { escopo, api } = criarEscopo()

    api.solicitarLocalizacao()

    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(api.posicao.value).toEqual({ lat: POSICAO.coords.latitude, lng: POSICAO.coords.longitude, precisao: 12 })

    escopo.stop()
  })

  it('informa quando o navegador não suporta geolocalização', () => {
    delete navigator.geolocation

    const { escopo, api } = criarEscopo()

    api.solicitarLocalizacao()

    expect(api.erro.value).toBe('Geolocalização não é suportada neste navegador.')

    escopo.stop()
  })
})
