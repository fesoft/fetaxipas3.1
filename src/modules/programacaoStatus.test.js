import { describe, it, expect } from 'vitest'
import {
  PROGRAMACAO_STATUS,
  STATUS_EM_ANDAMENTO,
  STATUS_CANCELADOS,
  normalizarProgramacaoStatus,
  statusProgramacaoLabel,
  statusProgramacaoGroup,
  isStatusAberto,
  isStatusEmAndamento,
  isStatusCancelado,
  isStatusFinalizado,
  isStatusEncerrado,
} from '@/modules/programacaoStatus'

describe('programacaoStatus', () => {
  it('normaliza letras e nomes do contrato', () => {
    expect(normalizarProgramacaoStatus('M')).toBe('M')
    expect(normalizarProgramacaoStatus('driver_on_the_way')).toBe('M')
    expect(normalizarProgramacaoStatus('cancelled_by_passenger')).toBe('Q')
    expect(normalizarProgramacaoStatus('  completed  ')).toBe('E')
  })

  it('retorna null para status vazio ou desconhecido', () => {
    expect(normalizarProgramacaoStatus(null)).toBeNull()
    expect(normalizarProgramacaoStatus('')).toBeNull()
    expect(normalizarProgramacaoStatus('X')).toBeNull()
  })

  it('traduz os novos status e mantém fallback para desconhecido', () => {
    expect(statusProgramacaoLabel('L')).toBe('Em andamento')
    expect(statusProgramacaoLabel('M')).toBe('Motorista a caminho')
    expect(statusProgramacaoLabel('N')).toBe('Aguardando passageiro')
    expect(statusProgramacaoLabel('O')).toBe('Em viagem')
    expect(statusProgramacaoLabel('P')).toBe('Cancelada pelo motorista')
    expect(statusProgramacaoLabel('Q')).toBe('Cancelada pelo passageiro')
    expect(statusProgramacaoLabel('X')).toBe('X')
  })

  it('agrupa os status por etapa', () => {
    expect(statusProgramacaoGroup('A')).toBe('aberto')
    expect(statusProgramacaoGroup('N')).toBe('andamento')
    expect(statusProgramacaoGroup('E')).toBe('finalizado')
    expect(statusProgramacaoGroup('Q')).toBe('cancelado')
  })

  it('identifica os grupos usados nos filtros e ações', () => {
    expect(STATUS_EM_ANDAMENTO).toEqual(['L', 'M', 'N', 'O'])
    expect(STATUS_CANCELADOS).toEqual(['C', 'P', 'Q'])

    expect(isStatusAberto('V')).toBe(true)
    expect(isStatusEmAndamento('L')).toBe(true)
    expect(isStatusEmAndamento('driver_waiting_passenger')).toBe(true)
    expect(isStatusEmAndamento('E')).toBe(false)
    expect(isStatusCancelado('P')).toBe(true)
    expect(isStatusFinalizado('E')).toBe(true)
    expect(isStatusEncerrado('E')).toBe(true)
    expect(isStatusEncerrado('M')).toBe(false)
  })

  it('mantém o mapa completo do contrato', () => {
    expect(Object.keys(PROGRAMACAO_STATUS)).toEqual([
      'I', 'V', 'A', 'L', 'M', 'N', 'O', 'E', 'P', 'C', 'Q',
    ])
  })
})
