// @/modules/motoristaFoto.js
// Carga e normalização da foto/selfie do motorista (cooperado).
//
// O endpoint /cooperado/selfie/{id} retorna a foto como data URI
// ("data:image/jpeg;base64,..."). Por robustez, também aceitamos o base64
// puro (sem prefixo) e URLs externas, para o <img>/<q-img> nunca receber
// um valor que o navegador não consiga renderizar.

const DATA_URI_REGEX = /^data:image\/[a-z0-9.+-]+;base64,/i
const BASE64_REGEX = /^[a-z0-9+/=]+$/i

/**
 * Normaliza o resultado do backend para um src de imagem utilizável.
 *
 * - null/vazio      → null (componente exibe o ícone de fallback);
 * - data URI        → retorna como está;
 * - base64 puro     → adiciona o prefixo data:image/jpeg;base64,;
 * - URL (http...)   → retorna como está.
 */
export function normalizarFotoMotorista(valor) {
  if (typeof valor !== 'string') return null

  const v = valor.trim()
  if (v === '') return null

  if (DATA_URI_REGEX.test(v)) return v

  // Base64 puro (sem prefixo): assume JPEG, como o backend já faz.
  if (BASE64_REGEX.test(v)) return `data:image/jpeg;base64,${v}`

  // Qualquer outra string (URL, caminho) é usada como src direto.
  return v
}

/**
 * Busca a selfie do motorista e a normaliza para exibição.
 *
 * Falhas de foto não devem quebrar o carregamento da lista: em caso de
 * erro retorna null (a UI cai no ícone de fallback).
 *
 * @param {{ get: Function }} api Instância axios ($api) usada nas requisições
 * @param {number|string|null} cooperadoId ID do cooperado/motorista
 * @returns {Promise<string|null>} data URI da foto ou null
 */
export async function loadFotoMotorista(api, cooperadoId) {
  if (!cooperadoId) return null

  try {
    const response = await api.get(`/cooperado/selfie/${cooperadoId}`)
    return normalizarFotoMotorista(response?.data?.resultado)
  } catch (error) {
    console.error('Erro ao carregar selfie:', error)
    return null
  }
}
