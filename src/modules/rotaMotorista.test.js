// Testes unitários de src/modules/rotaMotorista.js
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

import {
  distanciaHaversineKm,
  rotaAproximada,
  buscarRotaOsrm,
  calcularRota,
  formatarDistanciaKm,
  formatarDuracaoMin,
  formatarEta,
  limparCacheRota
} from '@/modules/rotaMotorista'

const ORIGEM = { lat: -12.7172608, lng: -38.330843 }
const DESTINO = { lat: -12.7272608, lng: -38.340843 }

const respostaOsrm = (overrides = {}) => ({
  ok: true,
  json: async () => ({
    code: 'Ok',
    routes: [
      {
        distance: 2400,
        duration: 480,
        geometry: {
          coordinates: [
            [ORIGEM.lng, ORIGEM.lat],
            [DESTINO.lng, DESTINO.lat]
          ]
        },
        ...overrides
      }
    ]
  })
})

describe('distanciaHaversineKm', () => {
  it('retorna 0 para o mesmo ponto', () => {
    expect(distanciaHaversineKm(ORIGEM, ORIGEM)).toBeCloseTo(0, 6)
  })

  it('calcula um grau de longitude no equador (~111,19 km)', () => {
    const distancia = distanciaHaversineKm({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })
    expect(distancia).toBeCloseTo(111.19, 1)
  })

  it('retorna null para coordenadas inválidas', () => {
    expect(distanciaHaversineKm(null, DESTINO)).toBeNull()
    expect(distanciaHaversineKm(ORIGEM, { lat: 'x', lng: 2 })).toBeNull()
  })
})

describe('rotaAproximada', () => {
  it('usa a distância em linha reta corrigida por um fator de via', () => {
    const rota = rotaAproximada({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })

    expect(rota.aproximada).toBe(true)
    expect(rota.distanciaKm).toBeCloseTo(111.19 * 1.3, 1)
    expect(rota.duracaoMin).toBeCloseTo((111.19 * 1.3 / 30) * 60, 1)
    expect(rota.coordenadas).toEqual([
      [0, 0],
      [0, 1]
    ])
  })

  it('retorna null sem coordenadas válidas', () => {
    expect(rotaAproximada(null, DESTINO)).toBeNull()
  })
})

describe('buscarRotaOsrm', () => {
  it('converte a geometria do OSRM de [lng, lat] para [lat, lng]', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(respostaOsrm())

    const rota = await buscarRotaOsrm(ORIGEM, DESTINO, { fetchImpl })

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const url = fetchImpl.mock.calls[0][0]
    expect(url).toContain('/route/v1/driving/')
    expect(url).toContain(`${ORIGEM.lng},${ORIGEM.lat};${DESTINO.lng},${DESTINO.lat}`)
    expect(url).toContain('geometries=geojson')

    expect(rota).toEqual({
      coordenadas: [
        [ORIGEM.lat, ORIGEM.lng],
        [DESTINO.lat, DESTINO.lng]
      ],
      distanciaKm: 2.4,
      duracaoMin: 8,
      aproximada: false
    })
  })

  it('rejeita quando a resposta HTTP não é OK', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) })

    await expect(buscarRotaOsrm(ORIGEM, DESTINO, { fetchImpl })).rejects.toThrow()
  })

  it('rejeita quando o OSRM não retorna uma rota válida', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ code: 'NoRoute', routes: [] })
    })

    await expect(buscarRotaOsrm(ORIGEM, DESTINO, { fetchImpl })).rejects.toThrow()
  })
})

describe('calcularRota', () => {
  beforeEach(() => {
    limparCacheRota()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('retorna a rota do OSRM quando disponível', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(respostaOsrm())

    const rota = await calcularRota(ORIGEM, DESTINO, { fetchImpl })

    expect(rota.aproximada).toBe(false)
    expect(rota.distanciaKm).toBeCloseTo(2.4, 3)
  })

  it('usa a rota aproximada quando o OSRM falha', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('offline'))

    const rota = await calcularRota(ORIGEM, DESTINO, { fetchImpl })

    expect(rota.aproximada).toBe(true)
    expect(rota.coordenadas).toHaveLength(2)
  })

  it('usa a rota aproximada quando o OSRM demora demais', async () => {
    vi.useFakeTimers()

    const fetchImpl = (url, { signal }) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => {
          const erro = new Error('abortado')
          erro.name = 'AbortError'
          reject(erro)
        })
      })

    const promessa = calcularRota(ORIGEM, DESTINO, { fetchImpl, timeoutMs: 100 })
    await vi.advanceTimersByTimeAsync(150)

    const rota = await promessa
    expect(rota.aproximada).toBe(true)
  })

  it('propaga o cancelamento externo sem cair no fallback', async () => {
    const controller = new AbortController()
    const fetchImpl = (url, { signal }) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => {
          const erro = new Error('abortado')
          erro.name = 'AbortError'
          reject(erro)
        })
      })

    const promessa = calcularRota(ORIGEM, DESTINO, { fetchImpl, signal: controller.signal })
    controller.abort()

    await expect(promessa).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('reaproveita o cache para as mesmas coordenadas', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(respostaOsrm())

    await calcularRota(ORIGEM, DESTINO, { fetchImpl })
    await calcularRota(ORIGEM, DESTINO, { fetchImpl })

    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('retorna null sem coordenadas válidas', async () => {
    await expect(calcularRota(null, DESTINO)).resolves.toBeNull()
  })
})

describe('formatação', () => {
  it('formata distância em metros e quilômetros', () => {
    expect(formatarDistanciaKm(0)).toBe('0 m')
    expect(formatarDistanciaKm(0.85)).toBe('850 m')
    expect(formatarDistanciaKm(2.44)).toBe('2,4 km')
    expect(formatarDistanciaKm(null)).toBe('')
  })

  it('formata duração em minutos e horas', () => {
    expect(formatarDuracaoMin(0)).toBe('~1 min')
    expect(formatarDuracaoMin(8)).toBe('~8 min')
    expect(formatarDuracaoMin(60)).toBe('~1 h')
    expect(formatarDuracaoMin(65)).toBe('~1 h 05 min')
    expect(formatarDuracaoMin(null)).toBe('')
  })

  it('monta o texto de ETA com duração e distância', () => {
    expect(formatarEta({ duracaoMin: 8, distanciaKm: 2.4 })).toBe('~8 min • 2,4 km')
    expect(formatarEta(null)).toBe('')
  })
})
