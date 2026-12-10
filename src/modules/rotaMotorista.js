/**
 * Cálculo de rota entre o passageiro e o motorista.
 *
 * Usa o OSRM público para obter geometria, distância e duração reais.
 * Quando o serviço está indisponível (rede, timeout ou resposta inválida),
 * devolve uma rota aproximada em linha reta para o mapa nunca ficar vazio.
 */

export const OSRM_BASE_URL = 'https://router.project-osrm.org'

const TIMEOUT_MS = 6000
const CACHE_TTL_MS = 60_000
const PRECISAO_CACHE = 4 // ~11 m: evita nova chamada a cada pequena variação do GPS
const FATOR_VIA_PADRAO = 1.3
const VELOCIDADE_URBANA_KMH = 30

const cacheRotas = new Map()

const coordenadaValida = (ponto) =>
  ponto !== null &&
  typeof ponto === 'object' &&
  Number.isFinite(ponto.lat) &&
  Number.isFinite(ponto.lng)

const arredondar = (valor) => Math.round(valor * 10 ** PRECISAO_CACHE) / 10 ** PRECISAO_CACHE

const chaveCache = (origem, destino) => {
  const formatar = (ponto) => `${arredondar(ponto.lat)},${arredondar(ponto.lng)}`
  return `${formatar(origem)};${formatar(destino)}`
}

/** Distância em linha reta entre dois pontos, em quilômetros. */
export function distanciaHaversineKm(origem, destino) {
  if (!coordenadaValida(origem) || !coordenadaValida(destino)) return null

  const raioTerraKm = 6371
  const paraRadianos = (graus) => (graus * Math.PI) / 180

  const dLat = paraRadianos(destino.lat - origem.lat)
  const dLng = paraRadianos(destino.lng - origem.lng)

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(paraRadianos(origem.lat)) *
      Math.cos(paraRadianos(destino.lat)) *
      Math.sin(dLng / 2) ** 2

  return 2 * raioTerraKm * Math.asin(Math.sqrt(a))
}

/**
 * Rota aproximada: linha reta entre os pontos com distância corrigida por um
 * fator de via e duração estimada por uma velocidade urbana média.
 */
export function rotaAproximada(
  origem,
  destino,
  { fatorVia = FATOR_VIA_PADRAO, velocidadeKmH = VELOCIDADE_URBANA_KMH } = {}
) {
  const linhaRetaKm = distanciaHaversineKm(origem, destino)
  if (linhaRetaKm === null) return null

  const distanciaKm = linhaRetaKm * fatorVia

  return {
    coordenadas: [
      [origem.lat, origem.lng],
      [destino.lat, destino.lng]
    ],
    distanciaKm,
    duracaoMin: (distanciaKm / velocidadeKmH) * 60,
    aproximada: true
  }
}

/**
 * Consulta o OSRM. Rejeita quando não há rota válida ou há erro na resposta.
 * O timeout interno é convertido em erro comum (fallback); o cancelamento
 * externo é propagado como AbortError para o chamador ignorar.
 */
export async function buscarRotaOsrm(
  origem,
  destino,
  { signal, timeoutMs = TIMEOUT_MS, baseUrl = OSRM_BASE_URL, fetchImpl } = {}
) {
  if (!coordenadaValida(origem) || !coordenadaValida(destino)) {
    throw new Error('Coordenadas inválidas para calcular a rota.')
  }

  const executarFetch = fetchImpl || globalThis.fetch
  if (typeof executarFetch !== 'function') {
    throw new Error('Serviço de rotas indisponível.')
  }

  const pontos = `${origem.lng},${origem.lat};${destino.lng},${destino.lat}`
  const url = `${baseUrl}/route/v1/driving/${pontos}?overview=full&geometries=geojson`

  const controller = new AbortController()
  let tempoEsgotado = false
  let removerListener = null

  if (signal) {
    if (signal.aborted) controller.abort()
    else {
      const abortar = () => controller.abort()
      signal.addEventListener('abort', abortar, { once: true })
      removerListener = () => signal.removeEventListener('abort', abortar)
    }
  }

  const timer = setTimeout(() => {
    tempoEsgotado = true
    controller.abort()
  }, timeoutMs)

  try {
    const resposta = await executarFetch(url, { signal: controller.signal })

    if (!resposta?.ok) {
      throw new Error(`Serviço de rotas respondeu ${resposta?.status ?? 'erro'}.`)
    }

    const dados = await resposta.json()
    const rota = dados?.routes?.[0]
    const coordenadas = rota?.geometry?.coordinates

    if (dados?.code !== 'Ok' || !Array.isArray(coordenadas) || coordenadas.length < 2) {
      throw new Error('Serviço de rotas não retornou uma rota válida.')
    }

    if (!Number.isFinite(rota.distance) || !Number.isFinite(rota.duration)) {
      throw new Error('Serviço de rotas não retornou distância/duração.')
    }

    return {
      coordenadas: coordenadas.map(([lng, lat]) => [lat, lng]),
      distanciaKm: rota.distance / 1000,
      duracaoMin: rota.duration / 60,
      aproximada: false
    }
  } catch (erro) {
    if (tempoEsgotado && !signal?.aborted) {
      throw new Error('Tempo esgotado ao calcular a rota.')
    }
    throw erro
  } finally {
    clearTimeout(timer)
    if (removerListener) removerListener()
  }
}

/**
 * Calcula a rota com cache e fallback automático.
 * - Retorna null sem coordenadas válidas.
 * - Propaga AbortError quando o chamador cancelou.
 * - Usa `rotaAproximada` em qualquer outra falha.
 */
export async function calcularRota(origem, destino, opcoes = {}) {
  if (!coordenadaValida(origem) || !coordenadaValida(destino)) return null

  const chave = chaveCache(origem, destino)
  const emCache = cacheRotas.get(chave)

  if (emCache && Date.now() - emCache.criadoEm < CACHE_TTL_MS) {
    return emCache.rota
  }

  try {
    const rota = await buscarRotaOsrm(origem, destino, opcoes)
    cacheRotas.set(chave, { criadoEm: Date.now(), rota })
    return rota
  } catch (erro) {
    if (erro?.name === 'AbortError' || opcoes.signal?.aborted) throw erro
    return rotaAproximada(origem, destino, opcoes)
  }
}

/** Distância legível: "850 m" ou "2,4 km". */
export function formatarDistanciaKm(km) {
  if (!Number.isFinite(km) || km < 0) return ''
  if (km < 1) return `${Math.round(km * 1000)} m`
  return `${km.toFixed(1).replace('.', ',')} km`
}

/** Duração legível: "~8 min" ou "~1 h 05 min". */
export function formatarDuracaoMin(min) {
  if (!Number.isFinite(min) || min < 0) return ''

  const total = Math.max(1, Math.round(min))
  if (total < 60) return `~${total} min`

  const horas = Math.floor(total / 60)
  const minutos = total % 60
  return minutos ? `~${horas} h ${String(minutos).padStart(2, '0')} min` : `~${horas} h`
}

/** Texto pronto para o card: "~8 min • 2,4 km". */
export function formatarEta(rota) {
  if (!rota) return ''

  const duracao = formatarDuracaoMin(rota.duracaoMin)
  if (!duracao) return ''

  const distancia = formatarDistanciaKm(rota.distanciaKm)
  return distancia ? `${duracao} • ${distancia}` : duracao
}

/** Limpa o cache (usado nos testes e ao trocar de viagem, se necessário). */
export function limparCacheRota() {
  cacheRotas.clear()
}
