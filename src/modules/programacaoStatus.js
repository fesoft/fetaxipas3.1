/**
 * Status da PROGRAMACAO usados pela api3 (letra) e pelo contrato do parceiro
 * (nome). As telas devem comparar sempre pelo código normalizado.
 */
export const PROGRAMACAO_STATUS = {
  I: { code: 'I', name: 'awaiting_authorization', label: 'Criada', group: 'aberto' },
  V: { code: 'V', name: 'requested', label: 'Enviada', group: 'aberto' },
  A: { code: 'A', name: 'scheduled', label: 'Confirmada', group: 'aberto' },
  L: { code: 'L', name: 'driver_assigned', label: 'Em andamento', group: 'andamento' },
  M: { code: 'M', name: 'driver_on_the_way', label: 'Motorista a caminho', group: 'andamento' },
  N: { code: 'N', name: 'driver_waiting_passenger', label: 'Aguardando passageiro', group: 'andamento' },
  O: { code: 'O', name: 'in_progress', label: 'Em viagem', group: 'andamento' },
  E: { code: 'E', name: 'completed', label: 'Finalizada', group: 'finalizado' },
  P: { code: 'P', name: 'cancelled_by_driver', label: 'Cancelada pelo motorista', group: 'cancelado' },
  C: { code: 'C', name: 'cancelled_by_center', label: 'Cancelada', group: 'cancelado' },
  Q: { code: 'Q', name: 'cancelled_by_passenger', label: 'Cancelada pelo passageiro', group: 'cancelado' },
}

export const STATUS_ABERTOS = ['I', 'V', 'A']
export const STATUS_EM_ANDAMENTO = ['L', 'M', 'N', 'O']
export const STATUS_CANCELADOS = ['C', 'P', 'Q']

const CODIGO_POR_NOME = Object.values(PROGRAMACAO_STATUS).reduce((acc, item) => {
  acc[item.name] = item.code
  return acc
}, {})

/**
 * Aceita letra ('M') ou nome do contrato ('driver_on_the_way').
 * Retorna o código em maiúscula ou null para valor desconhecido.
 */
export function normalizarProgramacaoStatus(status) {
  const valor = String(status ?? '').trim()
  if (!valor) return null

  const porNome = CODIGO_POR_NOME[valor.toLowerCase()]
  if (porNome) return porNome

  const codigo = valor.toUpperCase()
  return PROGRAMACAO_STATUS[codigo] ? codigo : null
}

export function statusProgramacaoLabel(status) {
  const codigo = normalizarProgramacaoStatus(status)
  return codigo ? PROGRAMACAO_STATUS[codigo].label : (status ?? '')
}

export function statusProgramacaoGroup(status) {
  const codigo = normalizarProgramacaoStatus(status)
  return codigo ? PROGRAMACAO_STATUS[codigo].group : null
}

export function isStatusAberto(status) {
  const codigo = normalizarProgramacaoStatus(status)
  return !!codigo && STATUS_ABERTOS.includes(codigo)
}

export function isStatusEmAndamento(status) {
  const codigo = normalizarProgramacaoStatus(status)
  return !!codigo && STATUS_EM_ANDAMENTO.includes(codigo)
}

export function isStatusCancelado(status) {
  const codigo = normalizarProgramacaoStatus(status)
  return !!codigo && STATUS_CANCELADOS.includes(codigo)
}

export function isStatusFinalizado(status) {
  return normalizarProgramacaoStatus(status) === 'E'
}

/**
 * Finalizada ou cancelada: a viagem não pode mais ser iniciada/reaberta.
 */
export function isStatusEncerrado(status) {
  return isStatusFinalizado(status) || isStatusCancelado(status)
}
