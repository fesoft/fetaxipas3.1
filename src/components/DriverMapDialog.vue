<template>
  <q-dialog
    v-model="aberto"
    maximized
    transition-show="slide-up"
    transition-hide="slide-down"
    @hide="aoEsconder"
  >
    <q-card class="mapa-dialog" flat>
      <div class="mapa-dialog__mapa">
        <DriverTrackingMap
          v-if="montarMapa && programacaoId"
          ref="mapaRef"
          expandido
          :mostrar-rodape="false"
          :mostrar-eta="false"
          :programacao-id="programacaoId"
          :motorista-nome="motoristaNome"
          @rota="aoAtualizarRota"
          @status="aoAtualizarStatus"
        />

        <div class="mapa-dialog__topo">
          <q-btn
            round
            unelevated
            class="mapa-dialog__voltar"
            icon="arrow_back"
            aria-label="Fechar mapa"
            @click="fechar"
          />

          <div class="mapa-dialog__titulo">
            <div class="ellipsis">Acompanhar viagem</div>
            <div class="mapa-dialog__subtitulo">#{{ programacaoId }}</div>
          </div>

          <q-badge v-if="statusMapa.temMotorista" color="positive" class="mapa-dialog__live">
            LIVE
          </q-badge>
        </div>
      </div>

      <footer class="mapa-dialog__sheet">
        <div class="mapa-dialog__handle" aria-hidden="true"></div>

        <div class="mapa-dialog__motorista">
          <q-avatar size="52px" class="mapa-dialog__avatar">
            <img v-if="motoristaFoto" :src="motoristaFoto" alt="Foto do motorista" />
            <q-icon v-else name="person" size="28px" />
          </q-avatar>

          <div class="mapa-dialog__motorista-info">
            <div class="text-subtitle1 text-weight-medium ellipsis">
              {{ motoristaNome || 'Motorista' }}
            </div>
            <div class="text-caption text-grey-7 ellipsis">
              {{ statusLabel || 'Motorista' }}
            </div>
          </div>
        </div>

        <div v-if="veiculo || placa" class="mapa-dialog__veiculo">
          <q-icon name="directions_car" size="20px" color="blue-6" />
          <span class="ellipsis">{{ veiculo }}</span>
          <q-badge v-if="placa" outline color="grey-8" class="mapa-dialog__placa">
            {{ placa }}
          </q-badge>
        </div>

        <div class="mapa-dialog__eta" aria-live="polite">
          <q-icon
            :name="chegou ? 'check_circle' : 'schedule'"
            size="22px"
            :color="chegou ? 'positive' : 'teal-7'"
          />

          <div class="mapa-dialog__eta-texto">
            <div class="text-body1 text-weight-medium ellipsis">{{ etaTitulo }}</div>
            <div class="text-caption text-grey-7 ellipsis">{{ etaDetalhe }}</div>
          </div>

          <q-icon v-if="resumoRota?.aproximada" name="info" size="18px" color="warning">
            <q-tooltip>Rota aproximada: o serviço de rotas está indisponível.</q-tooltip>
          </q-icon>
        </div>

        <div class="mapa-dialog__acoes">
          <q-btn
            v-if="!statusMapa.temPassageiro"
            outline
            no-caps
            color="primary"
            icon="my_location"
            label="Ativar localização"
            class="mapa-dialog__acao"
            :loading="statusMapa.carregandoLocalizacao"
            @click="ativarLocalizacao"
          />

          <q-btn
            v-if="mostrarWhatsapp"
            color="positive"
            no-caps
            icon="whatsapp"
            label="WhatsApp"
            class="mapa-dialog__acao"
            @click="emit('whatsapp')"
          />

          <q-btn
            outline
            no-caps
            color="primary"
            icon="center_focus_strong"
            label="Centralizar"
            class="mapa-dialog__acao"
            :disable="!statusMapa.temMotorista && !statusMapa.temPassageiro"
            @click="centralizar"
          />
        </div>
      </footer>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import DriverTrackingMap from '@/components/DriverTrackingMap.vue'
import { formatarDistanciaKm, formatarDuracaoMin } from '@/modules/rotaMotorista'

const STATUS_INICIAL = {
  texto: '',
  temMotorista: false,
  temPassageiro: false,
  erroLocalizacao: '',
  carregandoLocalizacao: false
}

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  programacaoId: { type: [Number, String], default: null },
  motoristaNome: { type: String, default: 'Motorista' },
  motoristaFoto: { type: String, default: '' },
  statusLabel: { type: String, default: '' },
  veiculo: { type: String, default: '' },
  placa: { type: String, default: '' },
  mostrarWhatsapp: { type: Boolean, default: true }
})

const emit = defineEmits(['update:modelValue', 'whatsapp', 'fechar'])

const aberto = computed({
  get: () => props.modelValue,
  set: (valor) => emit('update:modelValue', valor)
})

const montarMapa = ref(false)
const mapaRef = ref(null)
const resumoRota = ref(null)
const statusMapa = ref({ ...STATUS_INICIAL })

const chegou = computed(() => resumoRota.value?.chegou === true)

const etaTitulo = computed(() => {
  if (chegou.value) return 'O motorista chegou'
  if (resumoRota.value) return `Chega em ${formatarDuracaoMin(resumoRota.value.duracaoMin)}`
  if (statusMapa.value.carregandoLocalizacao) return 'Obtendo sua localização...'
  return 'Aguardando localização'
})

const etaDetalhe = computed(() => {
  if (resumoRota.value) {
    const distancia = formatarDistanciaKm(resumoRota.value.distanciaKm)
    return resumoRota.value.aproximada ? `${distancia} • estimativa` : distancia
  }

  return statusMapa.value.texto || 'Buscando posições...'
})

watch(
  () => props.modelValue,
  (valor) => {
    if (valor) montarMapa.value = true
  },
  { immediate: true }
)

const fechar = () => {
  aberto.value = false
}

const aoEsconder = () => {
  montarMapa.value = false
  resumoRota.value = null
  statusMapa.value = { ...STATUS_INICIAL }
  emit('fechar')
}

const aoAtualizarRota = (valor) => {
  resumoRota.value = valor
}

const aoAtualizarStatus = (valor) => {
  statusMapa.value = valor || { ...STATUS_INICIAL }
}

const centralizar = () => mapaRef.value?.centralizar()

const ativarLocalizacao = () => mapaRef.value?.solicitarLocalizacao()
</script>

<style scoped>
.mapa-dialog {
  width: 100%;
  max-width: 100%;
  height: 100vh;
  height: 100dvh;
  max-height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0;
  background: #e8eef0;
}

.mapa-dialog__mapa {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
}

.mapa-dialog__topo {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: calc(10px + env(safe-area-inset-top)) 12px 10px;
  pointer-events: none;
}

.mapa-dialog__topo > * {
  pointer-events: auto;
}

.mapa-dialog__voltar {
  flex: 0 0 auto;
  background: #fff;
  color: #263238;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.22);
}

.mapa-dialog__titulo {
  flex: 1 1 auto;
  min-width: 0;
  padding: 6px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  color: #263238;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.2;
}

.mapa-dialog__subtitulo {
  color: #78909c;
  font-size: 11px;
  font-weight: 400;
}

.mapa-dialog__live {
  flex: 0 0 auto;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.mapa-dialog__sheet {
  position: relative;
  z-index: 1200;
  margin-top: -18px;
  padding: 8px 16px calc(16px + env(safe-area-inset-bottom));
  border-radius: 20px 20px 0 0;
  background: #fff;
  color: #263238;
  box-shadow: 0 -6px 24px rgba(0, 0, 0, 0.15);
}

.mapa-dialog__handle {
  width: 40px;
  height: 4px;
  margin: 2px auto 12px;
  border-radius: 2px;
  background: #d5d5d5;
}

.mapa-dialog__motorista {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.mapa-dialog__avatar {
  flex: 0 0 auto;
  background: #e0f2f1;
  color: #00695c;
}

.mapa-dialog__motorista-info {
  flex: 1 1 auto;
  min-width: 0;
}

.mapa-dialog__veiculo {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  color: #455a64;
  font-size: 14px;
}

.mapa-dialog__veiculo span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mapa-dialog__placa {
  flex: 0 0 auto;
}

.mapa-dialog__eta {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #eef7f5;
}

.mapa-dialog__eta-texto {
  flex: 1 1 auto;
  min-width: 0;
}

.mapa-dialog__acoes {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.mapa-dialog__acao {
  flex: 1 1 140px;
}

@media (max-width: 360px) {
  .mapa-dialog__sheet {
    padding-left: 12px;
    padding-right: 12px;
  }
}

@media (max-height: 560px) {
  .mapa-dialog__handle {
    display: none;
  }

  .mapa-dialog__sheet {
    padding-top: 10px;
    padding-bottom: calc(10px + env(safe-area-inset-bottom));
  }

  .mapa-dialog__eta {
    margin-top: 8px;
    padding: 6px 10px;
  }

  .mapa-dialog__veiculo,
  .mapa-dialog__acoes {
    margin-top: 8px;
  }
}
</style>
