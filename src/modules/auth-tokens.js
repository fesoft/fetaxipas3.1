/**
 * Normaliza os tokens de autenticação devolvidos pela API.
 *
 * A apiCli3 responde em snake_case (`token`/`refresh_token`), enquanto a api3
 * responde em camelCase (`accessToken`/`refreshToken`). Manter as duas formas
 * evita que o app abra autenticado sem enviar o token nas requisições.
 */
export const extrairTokens = (data = {}) => ({
  accessToken: data.token || data.accessToken || null,
  refreshToken: data.refresh_token || data.refreshToken || null
})
