<template>
  <q-card class="q-ma-md">
    <q-card-section>
      <div class="row items-center">
        <div class="col">
          <div class="text-h6">Sessões ativas</div>
          <div class="text-caption text-grey-7">
            Você pode ter até {{ limiteSessoes }} sessões ativas simultaneamente. Ao
            atingir o limite, a sessão mais antiga é encerrada automaticamente.
          </div>
        </div>
        <div class="col-auto">
          <q-btn flat round dense icon="refresh" :loading="loading" @click="carregarSessoes">
            <q-tooltip>Recarregar sessões</q-tooltip>
          </q-btn>
        </div>
      </div>
    </q-card-section>

    <q-card-section class="q-pt-none">
      <q-table
        :rows="sessoes"
        :columns="columns"
        row-key="id"
        :loading="loading"
        :pagination="{ rowsPerPage: 10 }"
        :rows-per-page-options="[5, 10, 20]"
        flat
        bordered
      >
        <template v-slot:no-data>
          <div class="q-pa-md text-center text-grey-6">
            Nenhuma sessão ativa encontrada.
          </div>
        </template>

        <template v-slot:body-cell-dispositivo="props">
          <q-td :props="props">
            <span v-if="props.row.user_agent">
              <q-icon :name="iconeDispositivo(props.row)" size="sm" class="q-mr-xs" />
              <span>{{ descricaoDispositivo(props.row) }}</span>
              <q-tooltip :offset="[0, 8]">{{ props.row.user_agent }}</q-tooltip>
            </span>
            <span v-else class="text-grey-6">—</span>
          </q-td>
        </template>

        <template v-slot:body-cell-created_at="props">
          <q-td :props="props">{{ formatarData(props.row.created_at) }}</q-td>
        </template>

        <template v-slot:body-cell-last_used_at="props">
          <q-td :props="props">{{ formatarData(props.row.last_used_at) }}</q-td>
        </template>

        <template v-slot:body-cell-atual="props">
          <q-td :props="props">
            <q-badge v-if="props.row.atual" color="positive" label="Atual" />
            <span v-else class="text-grey-5">—</span>
          </q-td>
        </template>

        <template v-slot:body-cell-acoes="props">
          <q-td :props="props">
            <q-btn
              flat
              round
              dense
              color="negative"
              icon="logout"
              :loading="excluindoId === props.row.id"
              :disable="loading"
              @click="excluirSessao(props.row)"
            >
              <q-tooltip>Encerrar sessão</q-tooltip>
            </q-btn>
          </q-td>
        </template>
      </q-table>
    </q-card-section>
  </q-card>
</template>

<script>
import { defineComponent } from 'vue'
import { useAuthStore } from '@/stores/auth-store'

const UA_VAZIO = { browser: null, versao: null, os: null }

export default defineComponent({
  name: 'SessoesGrid',

  data: () => ({
    sessoes: [],
    loading: false,
    excluindoId: null,
    erro: null,
    columns: [
      { name: 'dispositivo', label: 'Dispositivo', field: 'user_agent', align: 'left', sortable: true },
      { name: 'ip', label: 'IP', field: 'ip', align: 'left', sortable: true },
      { name: 'created_at', label: 'Criado em', field: 'created_at', align: 'left', sortable: true },
      { name: 'last_used_at', label: 'Última atividade', field: 'last_used_at', align: 'left', sortable: true },
      { name: 'atual', label: 'Atual', field: 'atual', align: 'center' },
      { name: 'acoes', label: 'Ações', field: '', align: 'right' }
    ]
  }),

  computed: {
    limiteSessoes () {
      return 3
    }
  },

  methods: {
    async carregarSessoes () {
      this.loading = true
      this.erro = null
      try {
        const response = await this.$api.get('/auth_sessions')
        if (response.data && response.data.success) {
          this.sessoes = response.data.sessions || []
        } else {
          this.sessoes = []
          this.erro = (response.data && response.data.msg) || 'Não foi possível carregar as sessões.'
        }
      } catch (error) {
        this.erro = (error.response && error.response.data && error.response.data.msg) || 'Não foi possível carregar as sessões.'
        this.$q.notify({ type: 'negative', message: this.erro })
      } finally {
        this.loading = false
      }
    },

    excluirSessao (sessao) {
      const message = sessao.atual
        ? 'Esta é a sessão atual. Encerrá-la irá desconectar este dispositivo. Confirma?'
        : 'Confirma o encerramento desta sessão?'
      this.$q.dialog({
        title: 'Encerrar sessão',
        message,
        ok: { label: 'Encerrar', color: 'negative' },
        cancel: 'Cancelar'
      }).onOk(() => this.enviarExclusao(sessao))
    },

    async enviarExclusao (sessao) {
      this.excluindoId = sessao.id
      try {
        const response = await this.$api.delete(`/auth_sessions/${sessao.id}`)
        if (response.data && response.data.success) {
          this.$q.notify({ type: 'positive', message: response.data.msg || 'Sessão encerrada com sucesso' })
          if (sessao.atual) {
            // O backend já limpou os cookies — encerra o estado local e volta ao login.
            useAuthStore().logout()
            this.$router.replace({ name: 'loginUser' })
            return
          }
          await this.carregarSessoes()
        } else {
          this.$q.notify({
            type: 'negative',
            message: (response.data && response.data.msg) || 'Erro ao encerrar sessão'
          })
        }
      } catch (error) {
        this.$q.notify({
          type: 'negative',
          message: (error.response && error.response.data && error.response.data.msg) || 'Erro ao encerrar sessão'
        })
      } finally {
        this.excluindoId = null
      }
    },

    // Ex.: "Chrome 128 · Windows 10/11"
    descricaoDispositivo (sessao) {
      const { browser, versao, os } = this.parseUserAgent(sessao && sessao.user_agent)
      if (!browser && !os) return 'Dispositivo desconhecido'
      const partes = []
      if (browser) partes.push(versao ? `${browser} ${versao}` : browser)
      if (os) partes.push(os)
      return partes.join(' · ')
    },

    iconeDispositivo (sessao) {
      const { os } = this.parseUserAgent(sessao && sessao.user_agent)
      if (os === 'Android' || os === 'iOS') return 'smartphone'
      if (os) return 'laptop'
      return 'devices'
    },

    parseUserAgent (ua) {
      if (!ua) return { ...UA_VAZIO }

      let browser = null
      let versao = null
      if (/Edg\//.test(ua)) { browser = 'Edge'; versao = (ua.match(/Edg\/([\d.]+)/) || [])[1] }
      else if (/OPR\//.test(ua)) { browser = 'Opera'; versao = (ua.match(/OPR\/([\d.]+)/) || [])[1] }
      else if (/Chrome\//.test(ua)) { browser = 'Chrome'; versao = (ua.match(/Chrome\/([\d.]+)/) || [])[1] }
      else if (/Firefox\//.test(ua)) { browser = 'Firefox'; versao = (ua.match(/Firefox\/([\d.]+)/) || [])[1] }
      else if (/Version\/.+Safari\//.test(ua)) { browser = 'Safari'; versao = (ua.match(/Version\/([\d.]+)/) || [])[1] }

      let os = null
      if (/Windows NT 10\.0/.test(ua)) os = 'Windows 10/11'
      else if (/Windows NT 6\.3/.test(ua)) os = 'Windows 8.1'
      else if (/Windows NT 6\.1/.test(ua)) os = 'Windows 7'
      else if (/Windows/.test(ua)) os = 'Windows'
      else if (/Android/.test(ua)) os = 'Android'
      else if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS'
      else if (/Mac OS X/.test(ua)) os = 'macOS'
      else if (/Linux/.test(ua)) os = 'Linux'

      return { browser, versao, os }
    },

    formatarData (valor) {
      if (!valor) return '—'
      const texto = String(valor).trim()

      // Formato retornado pelo Firebird: "YYYY-MM-DD HH:MM:SS[.mmm]"
      const m = texto.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/)
      if (m) {
        const [, ano, mes, dia, hora = '0', min = '0', seg = '0'] = m
        const dt = new Date(+ano, +mes - 1, +dia, +hora, +min, +seg)
        return dt.toLocaleString('pt-BR', {
          day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
        })
      }

      // Fallback: tenta o Date nativo
      const d = new Date(texto)
      if (!isNaN(d.getTime())) {
        return d.toLocaleString('pt-BR', {
          day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
        })
      }
      return texto
    }
  },

  mounted () {
    this.carregarSessoes()
  }
})
</script>
