<template>
  <q-layout view="hHh Lpr fFf" class="bg-grey-2">
    <q-header elevated class="bg-primary text-white">
      <q-toolbar>
        <q-icon name="directions_car" class="q-mr-sm" size="30px" />
        <q-toolbar-title class="text-weight-medium">Passageiro Rastreio</q-toolbar-title>
        <q-chip dense :color="conectado ? 'lime-7' : 'grey-7'" text-color="black" icon="wifi">
          {{ conectado ? 'AO VIVO' : 'OFFLINE' }}
        </q-chip>
        <q-btn flat round dense icon="more_vert" v-if="conectado">
          <q-menu auto-close>
            <q-list>
              <q-item clickable @click="desconectar">
                <q-item-section avatar><q-icon name="link_off" /></q-item-section>
                <q-item-section>Desconectar</q-item-section>
              </q-item>
              <q-item clickable @click="centralizarNoMotorista">
                <q-item-section avatar><q-icon name="my_location" /></q-item-section>
                <q-item-section>Centralizar agora</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
      </q-toolbar>
    </q-header>

    <q-page-container>
      <q-page padding class="row justify-center">
        <!-- Token inválido / expirado -->
        <div v-if="estado === 'TOKEN_INVALIDO'" class="col-12 col-md-6 col-lg-5">
          <q-card flat bordered class="text-center q-pa-lg">
            <q-card-section>
              <q-icon name="error_outline" color="negative" size="4em" />
              <div class="text-h6 q-mt-sm text-negative">Link Expirado ou Inválido</div>
              <div class="text-body1 q-mt-sm">
                Este link de rastreio é inválido ou já expirou.
              </div>
            </q-card-section>
            <q-card-actions align="center">
              <q-btn label="Fechar" color="primary" @click="desconectar" />
            </q-card-actions>
          </q-card>
        </div>

        <!-- Verificando token -->
        <div v-else-if="estado === 'VERIFICANDO'" class="col-12">
          <div class="text-center q-pa-lg">
            <q-spinner-gears color="primary" size="3em" />
            <div class="text-h6 q-mt-sm">Verificando link de rastreio...</div>
          </div>
        </div>

        <div v-else class="col-12 col-md-10 col-lg-8">
          <!-- Cartão de controle -->
          <q-card flat bordered class="q-mb-md">
            <q-card-section>
              <div class="text-h6 text-primary">
                <q-icon name="tune" class="q-mr-sm" /> Acompanhar viagem ao vivo
              </div>
              
            </q-card-section>
            
            <q-card-section>
               <div class="row q-col-gutter-md">
                <div class="col-12 col-md-6">
                  <q-input
                    v-model="socketUrl"
                    label="URL do servidor Socket.IO"
                    dense outlined
                    hint="Ex: wss://meuservidor.com"
                    :disable="conectado"
                  >
                    <template #prepend><q-icon name="cloud_queue" /></template>
                  </q-input>
                </div>
                <div class="col-12 col-md-6">
                  <q-input
                    v-model="token"
                    label="Token de acesso (opcional)"
                    dense outlined
                    hint="Servidor pode exigir token"
                    :disable="conectado"
                  >
                    <template #prepend><q-icon name="vpn_key" /></template>
                  </q-input>
                </div>
                <div class="col-12 col-md-6">
                  <q-input
                    v-model="viagemId"
                    label="ID da viagem"
                    dense outlined
                    hint="Mesmo código utilizado pelo motorista"
                    :disable="conectado"
                  >
                    <template #prepend><q-icon name="tag" /></template>
                    <template #append>
                      <q-icon name="content_copy" class="cursor-pointer" @click="copiarIdViagem" v-if="viagemId" />
                    </template>
                  </q-input>
                </div>
                <div class="col-12 col-md-6 column justify-end">
                  <div class="row q-gutter-sm">
                    <q-btn
                      :label="conectado ? 'CONECTADO' : 'CONECTAR E RASTREAR'"
                      :color="conectado ? 'positive' : 'primary'"
                      :disable="conectado"
                      icon="link"
                      @click="conectar"
                      class="full-width"
                      no-caps
                    />
                    <q-btn
                      v-if="conectado"
                      label="Desconectar"
                      color="negative"
                      outline
                      icon="link_off"
                      @click="desconectar"
                      class="full-width q-mt-xs"
                      no-caps
                    />
                  </div>
                </div>
              </div>
            
              <q-banner class="q-mt-md" :class="conectado ? 'bg-light-blue-1' : 'bg-grey-3'" rounded>
                <div class="row items-center">
                  <q-icon :name="conectado ? 'wifi' : 'signal_wifi_off'" :color="conectado ? 'positive' : 'grey-8'" size="22px" class="q-mr-sm" />
                  <div class="text-body2 text-weight-medium">{{ statusMsg }}</div>
                </div>
              </q-banner>

              <div class="row q-col-gutter-sm q-mt-md" v-if="conectado">
                <div class="col-12 col-sm-5">
                  <q-card flat bordered class="bg-grey-1">
                    <q-card-section class="q-py-sm">
                      <div class="text-caption text-grey-7">📡 Última atualização</div>
                      <div class="text-h6 text-primary">{{ tempoUltimaAtualizacao }}</div>
                      <div class="text-caption" v-if="coordenadasMotorista">
                        {{ coordenadasFormatadas }}
                        <span class="text-green-8">● ativo</span>
                      </div>
                      <div v-else class="text-caption text-grey-6">⏳ Nenhuma posição recebida</div>
                    </q-card-section>
                  </q-card>
                </div>
                
                <div class="col-12 col-sm-7">
                  <div class="row q-gutter-sm justify-between items-center">
                    <div class="col-auto">
                      <q-toggle
                        v-model="seguirMotorista"
                        label="Seguir motorista automaticamente"
                        color="deep-purple"
                        icon="follow_the_signs"
                        @update:model-value="toggleSeguir"
                        dense
                      />
                    </div>
                    <div class="col-auto">
                      <q-btn
                        label="Centralizar agora"
                        icon="my_location"
                        color="deep-purple-6"
                        outline
                        :disable="!coordenadasMotorista"
                        @click="centralizarNoMotorista"
                        no-caps
                      />
                    </div>
                  </div>
                  <div class="text-caption text-grey-7 q-mt-sm" v-if="!seguirMotorista">
                    <q-icon name="info" size="14px" /> Modo manual: você pode navegar livremente no mapa.
                  </div>
                </div>
             

              </div>

              <div class="text-caption text-grey-7 q-mt-sm" v-if="!conectado">
                <q-icon name="info" size="16px" class="q-mr-xs" />
                O motorista precisa compartilhar a localização no mesmo ID de viagem para visualizar o veículo.
              </div>
            </q-card-section>
          </q-card>

          <!-- Mapa -->
          <q-card flat bordered class="overflow-hidden shadow-3">
            <q-card-section class="q-pa-none">
              <div id="map"></div>
            </q-card-section>
            <q-separator />
            <q-card-section class="q-py-sm bg-white">
              <div class="row items-center justify-between">
                <div>
                  <q-icon name="directions_car" color="deep-purple" size="28px" class="q-mr-sm" />
                  <span class="text-weight-medium text-grey-8">🚗 Ícone do motorista em tempo real</span>
                </div>
                <div v-if="conectado && coordenadasMotorista" class="text-caption text-grey-7">
                  <q-badge color="positive" rounded class="q-mr-xs">LIVE</q-badge>
                  <span>atualizações via socket</span>
                </div>
              </div>
            </q-card-section>
          </q-card>

          <div class="q-mt-md text-center text-caption text-grey-6 row justify-center items-center">
            <q-icon name="security" size="16px" class="q-mr-xs" />
            Modo passageiro: apenas visualização. Conecte no mesmo servidor que o motorista utiliza.
          </div>
        </div>
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useQuasar } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import { io } from 'socket.io-client'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// ----------------------------------------------------------------------
// Refs e estado
// ----------------------------------------------------------------------
const $q = useQuasar()
const route = useRoute()
const router = useRouter()

const socketUrl = ref('https://socket.fetaxi.com.br')
const token = ref('pass-token-abc')
const viagemId = ref('viagem-001')
const cooperativa = ref('d')

const conectado = ref(false)
const statusMsg = ref('📡 Pronto para rastrear. Defina o ID da viagem e clique em Conectar.')
const ultimaAtualizacao = ref(null)
const coordenadasMotorista = ref(null)
const seguirMotorista = ref(true)
const estado = ref('VERIFICANDO')
const API_BASE_URL = import.meta.env.BASE_URL || 'http://localhost:3000/api'

const programacao = ref({
    programacao_id: '',
    nome_motorista: '',
    cooperativa: ''
  })

// Elementos do mapa e socket (reativos não expostos)
let map = null
let motoristaMarker = null
let socket = null

// ----------------------------------------------------------------------
// Computed
// ----------------------------------------------------------------------
const tempoUltimaAtualizacao = computed(() => {
  if (!ultimaAtualizacao.value) return 'Nenhuma posição ainda'
  const diff = Math.floor((Date.now() - ultimaAtualizacao.value) / 1000)
  if (diff < 0) return 'Agora mesmo'
  if (diff < 60) return `⏱️ há ${diff} segundos`
  const minutos = Math.floor(diff / 60)
  return `⏱️ há ${minutos} minuto${minutos > 1 ? 's' : ''}`
})

const coordenadasFormatadas = computed(() => {
  if (!coordenadasMotorista.value) return null
  const { lat, lng } = coordenadasMotorista.value
  return `${lat.toFixed(6)}°, ${lng.toFixed(6)}°`
})

// ----------------------------------------------------------------------
// Funções do mapa
// ----------------------------------------------------------------------
function initMap() {
  if (map) return
  map = L.map('map').setView([-23.5505, -46.6333], 12)
  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; CartoDB',
    subdomains: 'abcd',
    maxZoom: 19,
    minZoom: 3
  }).addTo(map)

  // Ao arrastar o mapa, sugerir desativação do follow
  map.on('dragstart', () => {
    if (seguirMotorista.value && coordenadasMotorista.value) {
      $q.notify({
        message: 'Movimento manual detectado. Desative "Seguir" para manter visão livre.',
        position: 'bottom',
        timeout: 2000,
        color: 'info',
        icon: 'explore'
      })
    }
  })
}

function updateMotoristaMarker(lat, lng) {
  if (!map) initMap()
  if (!motoristaMarker) {
    motoristaMarker = L.marker([lat, lng], {
      icon: L.divIcon({
        html: '🚗',
        className: 'custom-div-icon',
        iconSize: [40, 40],
        popupAnchor: [0, -15]
      }),
      zIndexOffset: 1000
    }).addTo(map)
  } else {
    motoristaMarker.setLatLng([lat, lng])
  }

  const timeStr = ultimaAtualizacao.value ? new Date(ultimaAtualizacao.value).toLocaleTimeString() : 'agora'
  motoristaMarker.bindPopup(`
    <div style="font-weight:600;">🚖 ${programacao.value.nome_motorista} está a caminho</div>
    <div>⏱️ ${timeStr}</div>
    <div style="font-size:11px;">🟢 atualização em tempo real</div>
  `).openPopup()

  if (seguirMotorista.value && map) {
    map.setView([lat, lng], 15, { animate: true })
  }
}

function clearMotoristaMarker() {
  if (motoristaMarker) {
    motoristaMarker.remove()
    motoristaMarker = null
  }
  coordenadasMotorista.value = null
}

 const validarToken = async () => {
      estado.value = 'VERIFICANDO'
      token.value = route.params.token || ''

      if (!token.value) {
        estado.value = 'TOKEN_INVALIDO'
        viagemId.value = ''
        programacao.value = { programacao_id: '', nome_motorista: '', cooperativa: '' }
        return
      }

      try {
        const resposta = await fetch(`${API_BASE_URL}/programacao_validate_token/${token.value}`)
        const dados = await resposta.json()

        if (!resposta.ok) throw new Error(dados.message || 'Token inválido')

        if (dados.valid && dados.programacao) {
          programacao.value = dados.programacao
          viagemId.value = dados.programacao.programacao_id
          cooperativa.value = dados.programacao.cooperativa || 'd'
          estado.value = 'FORMULARIO'
        } else {
          throw new Error('Token inválido')
        }
      } catch (erro) {
        console.error(erro)
        viagemId.value = ''
        programacao.value = { programacao_id: '', nome_motorista: '', cooperativa: '' }
        estado.value = 'TOKEN_INVALIDO'
        $q.notify({ type: 'negative', message: 'Link inválido', timeout: 5000 })
      }
    }

// ----------------------------------------------------------------------
// Conexão e eventos Socket.IO
// ----------------------------------------------------------------------
function conectar() {
  if (estado.value !== 'FORMULARIO') {
    statusMsg.value = '❌ Link inválido ou não verificado.'
    $q.notify({ type: 'warning', message: 'Não é possível rastrear com um link inválido', position: 'top' })
    return
  }
  if (!viagemId.value?.trim()) {
    statusMsg.value = '❌ Informe o ID da viagem para rastrear.'
    $q.notify({ type: 'negative', message: 'ID da viagem é obrigatório', position: 'top' })
    return
  }
  if (!socketUrl.value.trim()) {
    statusMsg.value = '❌ Informe a URL do servidor Socket.IO'
    $q.notify({ type: 'negative', message: 'URL do servidor inválida', position: 'top' })
    return
  }
  if (!cooperativa.value?.trim()) {
    statusMsg.value = '❌ Informe o nome da cooperativa para rastrear.'
    $q.notify({ type: 'negative', message: 'Cooperativa é obrigatória', position: 'top' })
    return
  }

  if (socket) socket.disconnect()

  statusMsg.value = `🔌 Conectando a ${socketUrl.value} ...`
  socket = io(socketUrl.value, {
    transports: ['websocket', 'polling'],
    query: { token: token.value.trim() || 'passageiro-anonimo' },
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 2000
  })

  socket.on('connect', () => {
    conectado.value = true
    statusMsg.value = `✅ Conectado. Entrando na viagem "${viagemId.value}" da cooperativa "${cooperativa.value}"...`
    socket.emit('join_room', { 
      viagemId: viagemId.value, 
      cooperativa: cooperativa.value,
      tipo: 'passageiro' 
    })
    
  }) 

  socket.on('room_joined', (data) => {
    statusMsg.value = `🎫 Entrou na sala "${data.room}" como ${data.tipo}. Aguardando posição do motorista...`
    clearMotoristaMarker()
    ultimaAtualizacao.value = null
    $q.notify({ type: 'positive', message: `Conectado à viagem: ${data.room}`, position: 'top', timeout: 2000 })
  })

  socket.on('location_updated', (data) => {
    if (data && typeof data.lat === 'number' && typeof data.lng === 'number') {
      const { lat, lng } = data
      coordenadasMotorista.value = { lat, lng }
      ultimaAtualizacao.value = Date.now()
      if (!map) initMap()
      updateMotoristaMarker(lat, lng)
      statusMsg.value = `🚖 Motorista atualizado: ${lat.toFixed(6)}, ${lng.toFixed(6)} • ${new Date().toLocaleTimeString()}`
    }
  })

  socket.on('error', (errorMsg) => {
    statusMsg.value = `⚠️ Erro do servidor: ${errorMsg}`
    $q.notify({ type: 'warning', message: `Erro: ${errorMsg}`, timeout: 3000 })
  })

  socket.on('disconnect', (reason) => {
    conectado.value = false
    statusMsg.value = `🔴 Desconectado: ${reason}. Tente reconectar.`
    clearMotoristaMarker()
    ultimaAtualizacao.value = null
    $q.notify({ type: 'negative', message: 'Conexão perdida', timeout: 2500 })
  })

  socket.on('connect_error', (err) => {
    conectado.value = false
    statusMsg.value = `❌ Falha na conexão: ${err.message}`
    clearMotoristaMarker()
    $q.notify({ type: 'negative', message: `Erro de conexão: ${err.message}`, timeout: 4000 })
  })
}

function desconectar() {
  if (socket) {
    socket.disconnect()
    socket = null
  }
  conectado.value = false
  statusMsg.value = '⏹️ Desconectado manualmente.'
  clearMotoristaMarker()
  ultimaAtualizacao.value = null
  $q.notify({ type: 'info', message: 'Desconectado do servidor', position: 'top' })
}

function centralizarNoMotorista() {
  if (!conectado.value) {
    statusMsg.value = '⚠️ Conecte-se e entre na viagem primeiro.'
    $q.notify({ type: 'warning', message: 'Você não está conectado', position: 'center' })
    return
  }
  if (coordenadasMotorista.value) {
    const { lat, lng } = coordenadasMotorista.value
    if (map) {
      map.setView([lat, lng], 15, { animate: true })
      if (motoristaMarker) motoristaMarker.openPopup()
      statusMsg.value = `📍 Centralizado no motorista (${lat.toFixed(6)}, ${lng.toFixed(6)})`
      $q.notify({ type: 'info', message: 'Mapa centralizado no veículo', timeout: 1500, icon: 'my_location' })
    }
  } else {
    statusMsg.value = '🚫 Nenhuma posição do motorista recebida ainda.'
    $q.notify({ type: 'info', message: 'Aguardando posição...', timeout: 2000 })
  }
}

function toggleSeguir() {
  const msg = seguirMotorista.value
    ? 'Seguindo motorista automaticamente'
    : 'Modo manual: mapa não segue automaticamente'
  $q.notify({
    message: msg,
    color: seguirMotorista.value ? 'positive' : 'warning',
    icon: seguirMotorista.value ? 'follow_the_signs' : 'pan_tool',
    timeout: 1800,
    position: 'bottom'
  })
  if (seguirMotorista.value && coordenadasMotorista.value && map) {
    const { lat, lng } = coordenadasMotorista.value
    map.setView([lat, lng], 15, { animate: true })
  }
}

function copiarIdViagem() {
  if (!viagemId.value) return
  navigator.clipboard.writeText(viagemId.value)
  $q.notify({ type: 'positive', message: 'ID da viagem copiado!', icon: 'content_copy', timeout: 1200 })
}

// ----------------------------------------------------------------------
// Ciclo de vida
// ----------------------------------------------------------------------
onMounted(async() => {
  await validarToken()
  socketUrl.value = 'https://socket.fetaxi.com.br'
  //socketUrl.value = 'ws://localhost:3120'
  if (estado.value === 'FORMULARIO') {
    conectar()
    initMap()
  }
  window.addEventListener('resize', () => map?.invalidateSize())
})

onUnmounted(() => {
  if (socket) socket.disconnect()
  if (map) map.remove()
})
</script>

<style scoped>
.custom-div-icon {
  background: none;
  border: none;
  font-size: 40px;
  line-height: 1;
  text-shadow: 0 2px 5px rgba(0, 0, 0, 0.3);
  filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.2));
  transition: transform 0.1s ease;
}
.custom-div-icon:hover {
  transform: scale(1.05);
}
#map {
  height: 460px;
  width: 100%;
  border-radius: 20px;
  z-index: 1;
}
@media (max-width: 600px) {
  #map {
    height: 340px;
  }
  .custom-div-icon {
    font-size: 34px;
  }
}
.status-banner {
  border-left: 4px solid;
}
</style>