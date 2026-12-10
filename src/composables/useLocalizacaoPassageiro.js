import { computed, getCurrentScope, onScopeDispose, readonly, ref } from 'vue'

/**
 * Posição atual do passageiro via GPS do dispositivo.
 *
 * O watch é aberto uma única vez e compartilhado entre todos os cards de
 * viagem (refcount), evitando múltiplos prompts de permissão. A posição
 * permanece apenas no navegador: nada é enviado ao backend.
 */

const OPCOES_GPS = {
  enableHighAccuracy: true,
  maximumAge: 15000,
  timeout: 15000
}

const MENSAGENS_ERRO = {
  1: 'Permita o acesso à localização para ver a rota até você.',
  2: 'Não foi possível obter sua localização.',
  3: 'A localização demorou para responder. Tente novamente.'
}

const posicao = ref(null)
const erro = ref('')
const carregando = ref(false)

let watchId = null
let assinantes = 0

const geolocalizacaoSuportada = () =>
  typeof navigator !== 'undefined' && !!navigator.geolocation

function pararWatch() {
  if (watchId !== null && geolocalizacaoSuportada()) {
    navigator.geolocation.clearWatch(watchId)
  }
  watchId = null
}

function registrarPosicao(resultado) {
  const lat = Number(resultado?.coords?.latitude)
  const lng = Number(resultado?.coords?.longitude)

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return

  const precisao = Number(resultado?.coords?.accuracy)

  posicao.value = {
    lat,
    lng,
    precisao: Number.isFinite(precisao) ? precisao : null
  }
  erro.value = ''
  carregando.value = false
}

function registrarErro(falha) {
  erro.value = MENSAGENS_ERRO[falha?.code] ?? 'Não foi possível obter sua localização.'
  carregando.value = false

  // Permissão negada não se resolve sozinha: encerra até uma nova solicitação.
  if (falha?.code === 1) pararWatch()
}

function iniciarWatch() {
  if (!geolocalizacaoSuportada() || watchId !== null) return

  if (!posicao.value) carregando.value = true

  watchId = navigator.geolocation.watchPosition(
    registrarPosicao,
    registrarErro,
    OPCOES_GPS
  )
}

function solicitarLocalizacao() {
  if (!geolocalizacaoSuportada()) {
    erro.value = 'Geolocalização não é suportada neste navegador.'
    carregando.value = false
    return
  }

  carregando.value = true
  erro.value = ''

  navigator.geolocation.getCurrentPosition(
    (resultado) => {
      registrarPosicao(resultado)
      iniciarWatch()
    },
    registrarErro,
    OPCOES_GPS
  )
}

export function useLocalizacaoPassageiro() {
  assinantes += 1
  iniciarWatch()

  if (getCurrentScope()) {
    let liberado = false

    onScopeDispose(() => {
      if (liberado) return
      liberado = true
      assinantes = Math.max(0, assinantes - 1)

      if (assinantes === 0) {
        pararWatch()
        posicao.value = null
        erro.value = ''
        carregando.value = false
      }
    })
  }

  return {
    posicao: readonly(posicao),
    erro: readonly(erro),
    carregando: readonly(carregando),
    temPosicao: computed(() => posicao.value !== null),
    solicitarLocalizacao
  }
}
