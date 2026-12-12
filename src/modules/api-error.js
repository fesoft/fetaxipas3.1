/**
 * Extração e exibição padronizada de erros da API.
 *
 * A API responde erros como `{ success: false, msg }` com status HTTP
 * 400/401/403/404/409/429/500. Middlewares antigos podem responder `{ error }`.
 * Este módulo centraliza a leitura da mensagem para que os componentes não
 * precisem conhecer cada formato.
 */

export const DEFAULT_API_ERROR_MESSAGE = 'Ocorreu um erro ao processar a solicitação. Tente novamente mais tarde.'
export const NETWORK_ERROR_MESSAGE = 'Falha de conexão. Verifique sua internet e tente novamente.'

/**
 * Extrai a mensagem amigável de um erro do axios (ou de um Error comum).
 *
 * @param {unknown} error
 * @param {string} [fallback]
 * @returns {string}
 */
export function getApiErrorMessage (error, fallback = DEFAULT_API_ERROR_MESSAGE) {
  if (!error) return fallback

  // Erros de rede/timeout não trazem response.
  if (!error.response) {
    return error.apiMessage || NETWORK_ERROR_MESSAGE
  }

  const data = error.response.data

  if (typeof data === 'string' && data.trim() !== '') {
    return data
  }

  if (data && typeof data === 'object') {
    const candidates = [data.msg, data.message, data.error]
    for (const candidate of candidates) {
      if (typeof candidate === 'string' && candidate.trim() !== '') {
        return candidate
      }
    }

    // Erros de validação por campo (quando a API enviar).
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      const first = data.errors[0]
      if (typeof first === 'string' && first.trim() !== '') return first
      if (first && typeof first.message === 'string' && first.message.trim() !== '') return first.message
    }
  }

  return error.apiMessage || fallback
}

/**
 * Indica se o erro corresponde a um dos status HTTP informados.
 *
 * @param {unknown} error
 * @param {number|number[]} statuses
 * @returns {boolean}
 */
export function isHttpStatus (error, statuses) {
  const status = error?.response?.status
  if (typeof status !== 'number') return false
  return Array.isArray(statuses) ? statuses.includes(status) : status === statuses
}

/**
 * Exibe um toast negativo com a mensagem da API.
 *
 * @param {{ $q?: { notify: Function } }} vm Instância Vue (this)
 * @param {unknown} error
 * @param {string} [fallback]
 */
export function notifyApiError (vm, error, fallback = DEFAULT_API_ERROR_MESSAGE) {
  const message = getApiErrorMessage(error, fallback)
  vm?.$q?.notify?.({ type: 'negative', message, timeout: 8000 })
  return message
}
