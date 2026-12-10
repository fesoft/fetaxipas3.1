// @/modules/auth-refresh.js
//
// Renovação do access token do app fetaxi (tipo 'fetaxi').
//
// A api3 não usa cookies de autenticação para este app: o refresh token vai no
// corpo e os tokens novos voltam no JSON. Regras adotadas aqui:
//
// - `rotate: false`: o servidor reutiliza o refresh token. Sem rotação, uma
//   resposta perdida (rede caindo, aba fechada, PWA suspenso) não revoga o
//   token antigo — era isso que forçava o login na volta.
// - Somente rejeição explícita do servidor (401/403/419) ou a ausência local
//   do refresh token encerram a sessão. Falha de rede, timeout e 5xx são
//   transitórios: mantêm o usuário logado para a próxima tentativa.
// - Cooldown após falha transitória: com o token expirado e o dispositivo sem
//   rede, as requisições em andamento não disparam um refresh por chamada.
// - Single-flight: chamadas concorrentes compartilham a mesma renovação.

/** Tempo máximo de uma renovação (evita request pendurado travar a fila). */
export const REFRESH_TIMEOUT_MS = 15000

/** Janela em que novas renovações são bloqueadas após uma falha transitória. */
export const REFRESH_COOLDOWN_MS = 10000

/** Status em que o servidor rejeitou o refresh token de fato. */
const SESSION_INVALID_STATUS = [401, 403, 419]

/**
 * Indica se o erro significa que a sessão não pode mais ser renovada.
 *
 * Erros sem `response` (rede/timeout) e 5xx são transitórios.
 */
export const isSessionInvalid = (error) => {
  if (!error) return false
  if (error.sessionInvalid === true) return true
  return SESSION_INVALID_STATUS.includes(error.response?.status)
}

const sessionInvalidError = (message) => {
  const error = new Error(message)
  error.sessionInvalid = true
  return error
}

/**
 * Cria o renovador de tokens.
 *
 * @param {object} options
 * @param {string} options.tipo Tipo do app (header X-App-Tipo / body do refresh)
 * @param {(body: object) => Promise<{ data: object }>} options.post Transporte HTTP
 * @param {() => string|null} options.getRefreshToken Leitor do token atual
 * @param {(tokens: {accessToken: string, refreshToken: string}) => void} options.setTokens Gravador dos tokens
 * @param {() => number} [options.now] Relógio (injetável nos testes)
 */
export const createAuthRefresh = ({
  tipo,
  post,
  getRefreshToken,
  setTokens,
  now = () => Date.now()
} = {}) => {
  if (typeof post !== 'function') throw new TypeError('createAuthRefresh: post é obrigatório')
  if (typeof getRefreshToken !== 'function') throw new TypeError('createAuthRefresh: getRefreshToken é obrigatório')
  if (typeof setTokens !== 'function') throw new TypeError('createAuthRefresh: setTokens é obrigatório')

  let inFlight = null
  let lastFailureAt = 0

  const inCooldown = () => lastFailureAt > 0 && (now() - lastFailureAt) < REFRESH_COOLDOWN_MS

  const execute = async () => {
    const refreshToken = getRefreshToken()
    if (!refreshToken) {
      throw sessionInvalidError('Refresh token não disponível')
    }

    let data
    try {
      ({ data } = await post({ tipo, refreshToken, rotate: false }))
    } catch (error) {
      if (!isSessionInvalid(error)) {
        lastFailureAt = now()
      }
      throw error
    }

    if (!data || typeof data.accessToken !== 'string' || data.accessToken === '') {
      lastFailureAt = now()
      throw new Error('Resposta de refresh sem accessToken')
    }

    setTokens({
      accessToken: data.accessToken,
      // Com rotate=false o servidor devolve o mesmo token; se uma versão
      // antiga omitir o campo, preservamos o atual.
      refreshToken: data.refreshToken || refreshToken
    })
    lastFailureAt = 0

    return data.accessToken
  }

  /**
   * Renova os tokens. Rejeita com `sessionInvalid === true` quando a sessão
   * não pode mais ser renovada; demais erros são transitórios.
   */
  const refreshTokens = () => {
    if (inFlight) return inFlight

    if (inCooldown()) {
      return Promise.reject(new Error('Refresh suspenso após falha recente de rede'))
    }

    inFlight = execute().finally(() => {
      inFlight = null
    })

    return inFlight
  }

  return { refreshTokens, inCooldown }
}
