<template>
  <div class="driver-tracking-map" :class="{ 'driver-tracking-map--expandido': expandido }">
    <div ref="mapEl" class="driver-tracking-map__canvas"></div>

    <div v-if="mostrarEta && rota" class="driver-tracking-map__eta" aria-live="polite">
      <q-icon name="directions_car" size="16px" />
      <span v-if="motoristaChegou" class="text-weight-medium">O motorista chegou</span>
      <template v-else>
        <span class="text-weight-medium">Chega em {{ formatarDuracaoMin(rota.duracaoMin) }}</span>
        <span class="driver-tracking-map__eta-distancia">
          {{ formatarDistanciaKm(rota.distanciaKm) }}
        </span>
      </template>
      <q-icon v-if="rotaAproximada" name="info" size="14px" class="driver-tracking-map__eta-aviso">
        <q-tooltip>Rota aproximada: o serviço de rotas está indisponível no momento.</q-tooltip>
      </q-icon>
    </div>

    <div v-else-if="mostrarEta && calculandoRota && temAmbos" class="driver-tracking-map__eta">
      <q-spinner-dots size="16px" />
      <span>Calculando rota...</span>
    </div>

    <div v-if="mostrarRodape" class="driver-tracking-map__footer">
      <div class="driver-tracking-map__status">
        <q-icon
          :name="temPosicao ? 'gps_fixed' : 'gps_off'"
          :color="temPosicao ? 'positive' : 'grey-6'"
          size="18px"
        />
        <span class="ellipsis">{{ statusTexto }}</span>
      </div>

      <div class="driver-tracking-map__acoes">
        <q-btn
          v-if="!posicaoPassageiro"
          dense
          flat
          no-caps
          icon="my_location"
          color="primary"
          label="Ativar localização"
          :loading="carregandoLocalizacao"
          aria-label="Ativar localização do passageiro"
          @click="solicitarLocalizacao"
        />
        <q-btn
          dense
          flat
          round
          icon="my_location"
          color="primary"
          :disable="!podeCentralizar"
          :aria-label="temAmbos ? 'Centralizar na rota' : 'Centralizar no motorista'"
          @click="centralizar"
        >
          <q-tooltip>{{ temAmbos ? 'Centralizar na rota' : 'Centralizar no motorista' }}</q-tooltip>
        </q-btn>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { api } from '@/boot/axios'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  calcularRota,
  distanciaHaversineKm,
  formatarDistanciaKm,
  formatarDuracaoMin
} from '@/modules/rotaMotorista'
import { useLocalizacaoPassageiro } from '@/composables/useLocalizacaoPassageiro'

// Centro inicial quando o motorista ainda não enviou nenhuma posição.
const CENTRO_PADRAO = [-12.7172608, -38.330843]
// Evita chamadas repetidas ao OSRM enquanto o motorista/passageiro se move pouco.
const INTERVALO_MIN_ROTA_MS = 20000
const DESLOCAMENTO_MIN_ROTA_M = 50
const LIMITE_CHEGADA_M = 120

const props = defineProps({
  programacaoId: { type: [Number, String], required: true },
  motoristaNome: { type: String, default: 'Motorista' },
  intervalo: { type: Number, default: 30000 },
  // Ocupa 100% da altura do container (usado no dialog fullscreen).
  expandido: { type: Boolean, default: false },
  mostrarRodape: { type: Boolean, default: true },
  mostrarEta: { type: Boolean, default: true }
})

const emit = defineEmits(['rota', 'status'])

const {
  posicao: posicaoPassageiro,
  erro: erroLocalizacao,
  carregando: carregandoLocalizacao,
  solicitarLocalizacao
} = useLocalizacaoPassageiro()

const mapEl = ref(null)
const posicao = ref(null)
const ultimaAtualizacao = ref(null)
const carregando = ref(false)
const falhou = ref(false)
const rota = ref(null)
const calculandoRota = ref(false)

let map = null
let marcadorMotorista = null
let marcadorPassageiro = null
let circuloPrecisao = null
let camadaRota = null
let timer = null
let primeiraPosicao = true
let visaoAjustada = false
let abortRota = null
let ultimaRotaEm = 0
let ultimasCoordenadasRota = null
let observadorTamanho = null

const temPosicao = computed(() => posicao.value !== null)
const temAmbos = computed(() => posicao.value !== null && posicaoPassageiro.value !== null)
const rotaAproximada = computed(() => rota.value?.aproximada === true)
const motoristaChegou = computed(
  () => !!rota.value && rota.value.distanciaKm * 1000 <= LIMITE_CHEGADA_M
)
const podeCentralizar = computed(() => temPosicao.value || posicaoPassageiro.value !== null)
const resumoRota = computed(() => {
  if (!rota.value) return null

  return {
    distanciaKm: rota.value.distanciaKm,
    duracaoMin: rota.value.duracaoMin,
    aproximada: rota.value.aproximada,
    chegou: rota.value.distanciaKm * 1000 <= LIMITE_CHEGADA_M
  }
})

const formatarHora = (valor) => {
  if (!valor) return 'agora'

  const texto = String(valor).trim()
  const data = new Date(texto.includes('T') ? texto : texto.replace(' ', 'T'))

  return Number.isNaN(data.getTime()) ? texto : data.toLocaleTimeString('pt-BR')
}

const statusTexto = computed(() => {
  if (erroLocalizacao.value && !posicaoPassageiro.value) return erroLocalizacao.value

  if (carregando.value && !posicao.value) return 'Buscando posição do motorista...'

  if (!posicao.value) {
    return falhou.value
      ? 'Não foi possível obter a posição do motorista.'
      : `Aguardando ${props.motoristaNome || 'o motorista'} compartilhar a localização...`
  }

  if (!posicaoPassageiro.value) {
    return carregandoLocalizacao.value
      ? 'Obtendo sua localização...'
      : 'Ative sua localização para ver a rota até você.'
  }

  if (motoristaChegou.value) return 'O motorista está muito próximo!'

  return `Última atualização: ${formatarHora(ultimaAtualizacao.value)}`
})

const statusMapa = computed(() => ({
  texto: statusTexto.value,
  temMotorista: temPosicao.value,
  temPassageiro: posicaoPassageiro.value !== null,
  erroLocalizacao: erroLocalizacao.value || '',
  carregandoLocalizacao: carregandoLocalizacao.value
}))

watch(resumoRota, (valor) => emit('rota', valor), { immediate: true })
watch(statusMapa, (valor) => emit('status', valor), { immediate: true })

const initMap = () => {
  if (map || !mapEl.value) return

  const centro = posicaoPassageiro.value
    ? [posicaoPassageiro.value.lat, posicaoPassageiro.value.lng]
    : CENTRO_PADRAO

  map = L.map(mapEl.value, {
    zoomControl: true,
    attributionControl: true
  }).setView(centro, posicaoPassageiro.value ? 15 : 13)

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map)
}

const ajustarVisaoInicial = () => {
  if (visaoAjustada || !map || !posicao.value || !posicaoPassageiro.value) return

  const limites = L.latLngBounds([
    [posicao.value.lat, posicao.value.lng],
    [posicaoPassageiro.value.lat, posicaoPassageiro.value.lng]
  ])

  map.fitBounds(limites, { padding: [28, 28], maxZoom: 16 })
  visaoAjustada = true
}

const atualizarMarcadorMotorista = (lat, lng) => {
  if (!map) initMap()
  if (!map) return

  if (!marcadorMotorista) {
    marcadorMotorista = L.marker([lat, lng], {
      icon: L.divIcon({
        html: '<div class="driver-tracking-map__pin">🚗</div>',
        className: 'driver-tracking-map__icon',
        iconSize: [38, 38],
        iconAnchor: [19, 19]
      }),
      zIndexOffset: 1000
    }).addTo(map)
  } else {
    marcadorMotorista.setLatLng([lat, lng])
  }

  if (primeiraPosicao && !posicaoPassageiro.value) {
    map.setView([lat, lng], 16, { animate: false })
    primeiraPosicao = false
  }

  ajustarVisaoInicial()
}

const aplicarPosicaoPassageiro = () => {
  const atual = posicaoPassageiro.value
  if (!atual) return

  if (!map) initMap()
  if (!map) return

  if (!marcadorPassageiro) {
    marcadorPassageiro = L.marker([atual.lat, atual.lng], {
      icon: L.divIcon({
        html: '<div class="driver-tracking-map__pin driver-tracking-map__pin--passageiro"></div>',
        className: 'driver-tracking-map__icon',
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      }),
      zIndexOffset: 900
    })
      .addTo(map)
      .bindPopup('Você está aqui')
  } else {
    marcadorPassageiro.setLatLng([atual.lat, atual.lng])
  }

  const raio = Number.isFinite(atual.precisao) && atual.precisao > 0 ? atual.precisao : 0
  const estiloPrecisao = {
    radius: raio,
    color: '#1e88e5',
    weight: 1,
    opacity: raio ? 0.4 : 0,
    fillColor: '#1e88e5',
    fillOpacity: raio ? 0.08 : 0
  }

  if (!circuloPrecisao) {
    circuloPrecisao = L.circle([atual.lat, atual.lng], estiloPrecisao).addTo(map)
  } else {
    circuloPrecisao.setLatLng([atual.lat, atual.lng])
    circuloPrecisao.setRadius(raio)
    circuloPrecisao.setStyle({ opacity: estiloPrecisao.opacity, fillOpacity: estiloPrecisao.fillOpacity })
  }

  ajustarVisaoInicial()
}

const desenharRota = (resultado) => {
  if (!map || !Array.isArray(resultado?.coordenadas) || resultado.coordenadas.length < 2) return

  if (!camadaRota) camadaRota = L.layerGroup().addTo(map)
  camadaRota.clearLayers()

  const pontos = resultado.coordenadas

  if (!resultado.aproximada) {
    L.polyline(pontos, { color: '#ffffff', weight: 9, opacity: 0.9 }).addTo(camadaRota)
  }

  L.polyline(
    pontos,
    resultado.aproximada
      ? { color: '#9e9e9e', weight: 4, opacity: 0.95, dashArray: '8 8' }
      : { color: '#00897b', weight: 5, opacity: 0.95 }
  ).addTo(camadaRota)
}

const deslocamentoSuficiente = () => {
  if (!ultimasCoordenadasRota || !posicao.value || !posicaoPassageiro.value) return true

  const emMetros = (a, b) => {
    const km = distanciaHaversineKm(a, b)
    return Number.isFinite(km) ? km * 1000 : Infinity
  }

  const moveuMotorista = emMetros(ultimasCoordenadasRota.motorista, posicao.value)
  const moveuPassageiro = emMetros(ultimasCoordenadasRota.passageiro, posicaoPassageiro.value)

  return moveuMotorista >= DESLOCAMENTO_MIN_ROTA_M || moveuPassageiro >= DESLOCAMENTO_MIN_ROTA_M
}

const atualizarRota = async ({ forcar = false } = {}) => {
  if (!posicao.value || !posicaoPassageiro.value) return
  if (calculandoRota.value) return

  if (!forcar) {
    if (ultimaRotaEm && Date.now() - ultimaRotaEm < INTERVALO_MIN_ROTA_MS) return
    if (!deslocamentoSuficiente()) return
  }

  const origem = { lat: posicaoPassageiro.value.lat, lng: posicaoPassageiro.value.lng }
  const destino = { lat: posicao.value.lat, lng: posicao.value.lng }

  abortRota?.abort()
  const controller = new AbortController()
  abortRota = controller
  calculandoRota.value = true

  try {
    const resultado = await calcularRota(origem, destino, { signal: controller.signal })
    if (!resultado || controller.signal.aborted) return

    rota.value = resultado
    ultimaRotaEm = Date.now()
    ultimasCoordenadasRota = { motorista: destino, passageiro: origem }

    desenharRota(resultado)
    ajustarVisaoInicial()
  } catch (erro) {
    if (erro?.name !== 'AbortError') rota.value = null
  } finally {
    if (abortRota === controller) {
      abortRota = null
      calculandoRota.value = false
    }
  }
}

const carregarLocalizacao = async () => {
  if (!props.programacaoId || carregando.value) return

  carregando.value = true
  try {
    const { data } = await api.get(`/passageiro_localizacao_motorista/${props.programacaoId}`)
    const localizacao = data?.success ? data.resultado : null

    if (localizacao) {
      const lat = Number(localizacao.LATITUDE)
      const lng = Number(localizacao.LONGITUDE)

      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        posicao.value = { lat, lng }
        ultimaAtualizacao.value = localizacao.UPDATED_AT || null
        falhou.value = false
        atualizarMarcadorMotorista(lat, lng)
        await atualizarRota()
        return
      }
    }

    falhou.value = !posicao.value
  } catch {
    // Sem log de coordenadas: apenas sinaliza no rodapé do mapa.
    falhou.value = true
  } finally {
    carregando.value = false
  }
}

const centralizar = () => {
  if (!map) return

  const pontos = []
  if (rota.value?.coordenadas?.length > 1) pontos.push(...rota.value.coordenadas)
  if (posicaoPassageiro.value) pontos.push([posicaoPassageiro.value.lat, posicaoPassageiro.value.lng])
  if (posicao.value) pontos.push([posicao.value.lat, posicao.value.lng])

  if (!pontos.length) return

  if (pontos.length === 1) {
    map.setView(pontos[0], 16, { animate: true })
    return
  }

  map.fitBounds(L.latLngBounds(pontos), { padding: [28, 28], maxZoom: 16, animate: true })
}

defineExpose({ centralizar, solicitarLocalizacao })

const aoMudarVisibilidade = () => {
  if (document.visibilityState !== 'visible') return

  carregarLocalizacao()
  nextTick(() => map?.invalidateSize())

  if (posicaoPassageiro.value) atualizarRota({ forcar: true })
}

const pararWatchPosicao = watch(posicaoPassageiro, (atual) => {
  if (!atual) return

  aplicarPosicaoPassageiro()
  atualizarRota()
})

onMounted(async () => {
  initMap()
  await nextTick()
  map?.invalidateSize()

  if (typeof ResizeObserver !== 'undefined' && mapEl.value) {
    observadorTamanho = new ResizeObserver(() => map?.invalidateSize())
    observadorTamanho.observe(mapEl.value)
  }

  aplicarPosicaoPassageiro()

  await carregarLocalizacao()
  timer = setInterval(carregarLocalizacao, props.intervalo)
  document.addEventListener('visibilitychange', aoMudarVisibilidade)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  timer = null
  document.removeEventListener('visibilitychange', aoMudarVisibilidade)

  if (observadorTamanho) observadorTamanho.disconnect()
  observadorTamanho = null

  pararWatchPosicao()

  abortRota?.abort()
  abortRota = null
  calculandoRota.value = false

  if (map) map.remove()
  map = null
  marcadorMotorista = null
  marcadorPassageiro = null
  circuloPrecisao = null
  camadaRota = null
})
</script>

<style scoped>
.driver-tracking-map {
  position: relative;
  border: 1px solid #e0e0e0;
  border-radius: 12px;
  overflow: hidden;
  background: #fff;
}

.driver-tracking-map__canvas {
  height: 240px;
  width: 100%;
  z-index: 1;
}

.driver-tracking-map--expandido {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  border: 0;
  border-radius: 0;
}

.driver-tracking-map--expandido .driver-tracking-map__canvas {
  flex: 1 1 auto;
  height: auto;
  min-height: 0;
}

.driver-tracking-map__eta {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 800;
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: calc(100% - 70px);
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18);
  color: #00695c;
  font-size: 12px;
  line-height: 1.2;
  white-space: nowrap;
}

.driver-tracking-map__eta > span {
  overflow: hidden;
  text-overflow: ellipsis;
}

.driver-tracking-map__eta-distancia {
  color: #616161;
  white-space: nowrap;
}

.driver-tracking-map__eta-aviso {
  color: #f29b38;
}

.driver-tracking-map__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 8px 4px 12px;
  border-top: 1px solid #eee;
}

.driver-tracking-map__status {
  display: flex;
  flex: 1 1 160px;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: #616161;
  font-size: 12px;
}

.driver-tracking-map__status span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.driver-tracking-map__acoes {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}

:deep(.driver-tracking-map__icon) {
  background: none;
  border: none;
}

:deep(.driver-tracking-map__pin) {
  font-size: 30px;
  line-height: 38px;
  text-align: center;
  filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.25));
}

:deep(.driver-tracking-map__pin--passageiro) {
  width: 16px;
  height: 16px;
  margin: 2px;
  border: 3px solid #fff;
  border-radius: 50%;
  background: #1e88e5;
  animation: driver-tracking-map-pulso 2s ease-out infinite;
}

@keyframes driver-tracking-map-pulso {
  0% {
    box-shadow: 0 0 0 0 rgba(30, 136, 229, 0.45);
  }
  70% {
    box-shadow: 0 0 0 12px rgba(30, 136, 229, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(30, 136, 229, 0);
  }
}

@media (max-width: 600px) {
  .driver-tracking-map__canvas {
    height: 200px;
  }
}
</style>
