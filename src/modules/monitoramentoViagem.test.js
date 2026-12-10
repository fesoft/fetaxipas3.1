// Testes unitários de src/modules/monitoramentoViagem.js
import { describe, it, expect } from 'vitest'

import { normalizarSimNao, podeMonitorarViagem, podeAssinarViagem } from '@/modules/monitoramentoViagem'

describe('normalizarSimNao', () => {
  it('remove espaços e coloca em maiúscula', () => {
    expect(normalizarSimNao(' s ')).toBe('S')
    expect(normalizarSimNao('n')).toBe('N')
  })

  it('trata nulos e indefinidos como vazio', () => {
    expect(normalizarSimNao(null)).toBe('')
    expect(normalizarSimNao(undefined)).toBe('')
  })
})

describe('podeMonitorarViagem', () => {
  it('habilita somente quando o backend retorna S', () => {
    expect(podeMonitorarViagem({ MONITORAR_VIAGEM: 'S' })).toBe(true)
    expect(podeMonitorarViagem({ MONITORAR_VIAGEM: 's' })).toBe(true)
    expect(podeMonitorarViagem({ MONITORAR_VIAGEM: ' S ' })).toBe(true)
  })

  it('bloqueia N, vazio, ausente ou linha inválida', () => {
    expect(podeMonitorarViagem({ MONITORAR_VIAGEM: 'N' })).toBe(false)
    expect(podeMonitorarViagem({ MONITORAR_VIAGEM: '' })).toBe(false)
    expect(podeMonitorarViagem({})).toBe(false)
    expect(podeMonitorarViagem(null)).toBe(false)
    expect(podeMonitorarViagem(undefined)).toBe(false)
  })
})

describe('podeAssinarViagem', () => {
  it('habilita o QR/código somente quando PASSAGEIRO_ASSINA é S', () => {
    expect(podeAssinarViagem({ PASSAGEIRO_ASSINA: 'S' })).toBe(true)
    expect(podeAssinarViagem({ PASSAGEIRO_ASSINA: 's' })).toBe(true)
    expect(podeAssinarViagem({ PASSAGEIRO_ASSINA: ' S ' })).toBe(true)
  })

  it('bloqueia N, vazio, ausente ou linha inválida', () => {
    expect(podeAssinarViagem({ PASSAGEIRO_ASSINA: 'N' })).toBe(false)
    expect(podeAssinarViagem({ PASSAGEIRO_ASSINA: '' })).toBe(false)
    expect(podeAssinarViagem({})).toBe(false)
    expect(podeAssinarViagem(null)).toBe(false)
    expect(podeAssinarViagem(undefined)).toBe(false)
  })
})
