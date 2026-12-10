<template>
  <q-card class="q-mb-md">
    <q-card-section>
      <div class="row items-center">
        <div class="col">
          <div class="text-h6">Autenticação em Dois Fatores (2FA)</div>
          <div class="text-caption text-grey-7">
            {{ statusMensagem }}
          </div>
          <div v-if="status.ativo && status.ativado_em" class="text-caption text-grey-7">
            Ativado em: {{ formatarData(status.ativado_em) }}
          </div>
        </div>
        <div class="col-auto">
          <q-icon
            :name="status.ativo ? 'lock' : 'lock_open'"
            :color="status.ativo ? 'positive' : 'grey-5'"
            size="lg"
          />
        </div>
      </div>
    </q-card-section>

    <q-card-actions>
      <q-btn
        v-if="!status.ativo"
        label="Ativar 2FA"
        color="positive"
        icon="lock"
        @click="$router.push('/dashboard/ativar-totp')"
      />
      <q-btn
        v-else
        label="Desativar 2FA"
        color="negative"
        icon="lock_open"
        @click="abrirDialogDesativar"
      />
      <q-btn
        v-if="status.ativo"
        label="Ver Códigos de Backup"
        color="secondary"
        flat
        @click="verCodigosBackup"
      />
    </q-card-actions>
  </q-card>

  <!-- Dialog para desativar TOTP -->
  <q-dialog v-model="dialogDesativar">
    <q-card style="width: 350px;">
      <q-bar class="bg-negative text-white">
        <div class="text-weight-bold">Desativar 2FA</div>
        <q-space />
        <q-btn flat dense icon="close" v-close-popup />
      </q-bar>

      <q-card-section>
        <div class="text-body2 q-mb-md">
          Para desativar a autenticação em dois fatores, confirme sua senha:
        </div>

        <q-input
          v-model="senhaDesativacao"
          label="Sua Senha *"
          :type="isPassword ? 'password' : 'text'"
          :rules="[val => !!val || 'Digite sua senha']"
          class="q-mb-md"
        >
          <template v-slot:append>
            <q-icon
              :name="isPassword ? 'visibility_off' : 'visibility'"
              class="cursor-pointer"
              @click="isPassword = !isPassword"
            />
          </template>
        </q-input>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn label="Cancelar" color="grey-7" flat v-close-popup />
        <q-btn
          label="Desativar"
          color="negative"
          @click="desativarTOTP"
          :loading="loadingDesativar"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'StatusTotp',
  data: () => {
    return {
      status: {
        ativo: false,
        ativado_em: null
      },
      dialogDesativar: false,
      senhaDesativacao: '',
      isPassword: true,
      loadingDesativar: false
    }
  },

  computed: {
    statusMensagem() {
      return this.status.ativo
        ? 'A autenticação em dois fatores está ativada para sua conta.'
        : 'Proteja sua conta ativando a autenticação em dois fatores.'
    }
  },

  methods: {
    async carregarStatus() {
      try {
        const response = await this.$api.get('/totp/status')
        if (response.data.success) {
          this.status = response.data
        }
      } catch (error) {
        console.error('Erro ao carregar status TOTP:', error)
      }
    },

    formatarData(data) {
      return new Date(data).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    },

    abrirDialogDesativar() {
      this.senhaDesativacao = ''
      this.dialogDesativar = true
    },

    async desativarTOTP() {
      try {
        this.loadingDesativar = true

        const dados = {
          senha: this.senhaDesativacao
        }

        const response = await this.$api.post('/totp/desativar', dados)

        if (response.data.success) {
          this.$q.notify({
            type: 'positive',
            message: response.data.msg
          })

          this.dialogDesativar = false
          await this.carregarStatus()
        } else {
          this.$q.notify({
            type: 'negative',
            message: response.data.msg || 'Erro ao desativar TOTP'
          })
        }
      } catch (error) {
        console.error('Erro ao desativar TOTP:', error)

        const msg = error.response && error.response.data && error.response.data.msg;
        this.$q.notify({
          type: 'negative',
          message: msg || 'Erro ao desativar autenticação em dois fatores'
        })
      } finally {
        this.loadingDesativar = false
      }
    },

    async verCodigosBackup() {
      try {
        const response = await this.$api.get('/totp/backup-codes')
        if (response.data && response.data.success && response.data.resultado) {
          const codigos = Array.isArray(response.data.resultado)
            ? response.data.resultado.join('  ')
            : response.data.resultado
          this.$q.dialog({
            title: 'Códigos de Backup',
            message: `Guarde estes códigos em um local seguro. Cada código só pode ser usado uma vez:\n\n${codigos}`,
            ok: {
              label: 'Fechar',
              color: 'positive'
            }
          })
          return
        }
        throw new Error('Nenhum código disponível')
      } catch (error) {
        console.error('Erro ao carregar códigos de backup:', error)
        this.$q.notify({
          type: 'warning',
          message: 'Não foi possível carregar os códigos de backup. Contate o suporte.',
          timeout: 5000
        })
      }
    }
  },

  mounted() {
    this.carregarStatus()
  }
})
</script>
