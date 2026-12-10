/**
 * Regras de exibição do monitoramento da viagem.
 *
 * O backend calcula `MONITORAR_VIAGEM` na listagem do passageiro a partir de
 * PARAMETROS.MONITORAR_VIAGEM E CLIENTE.MONITORAR_VIAGEM, e devolve
 * `PASSAGEIRO_ASSINA` diretamente de CLIENTE. A tela apenas interpreta os
 * campos, normalizando espaços e caixa.
 */
export function normalizarSimNao(valor) {
  return String(valor ?? '').trim().toUpperCase()
}

export function podeMonitorarViagem(row) {
  return normalizarSimNao(row?.MONITORAR_VIAGEM) === 'S'
}

export function podeAssinarViagem(row) {
  return normalizarSimNao(row?.PASSAGEIRO_ASSINA) === 'S'
}
