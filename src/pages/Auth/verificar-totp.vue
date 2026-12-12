<template>
  <q-page padding class="docs-input row items-center justify-center">
    <div style="width: 300px; max-width: 90vw;" @keydown.enter="verificarCodigo">
      <q-form
        ref="formVerificacao"
        autocorrect="off"
        autocapitalize="off"
        autocomplete="off"
        spellcheck="false"
        @submit="verificarCodigo"
      >
        <q-card>
          <q-bar class="bg-primary text-white rounded-top-bar">
            <q-btn flat dense icon="arrow_back" @click="voltarLogin" />
            <q-space />
            <div class="text-weight-bold">
              Verificação de Segurança
            </div>
            <q-space />
          </q-bar>

          <q-card-section class="text-center q-pt-lg">
            <q-icon
              name="lock"
              color="primary"
              size="xl"
              class="q-mb-md"
            />

            <div class="text-h6 q-mb-sm">Autenticação em Dois Fatores</div>

            <div class="text-body2 text-grey-7 q-mb-lg">
              Para continuar, digite o código de 6 dígitos do seu aplicativo autenticador.
            </div>

            <!-- Usuário logado -->
            <div class="q-mb-lg text-left">
              <div class="text-caption text-grey-7">Usuário:</div>
              <div class="text-weight-medium">{{ usuarioLogin }}</div>
            </div>

            <!-- Campo do código TOTP -->
            <q-input
              v-model="codigo"
              label="Código de Verificação *"
              :dense="!$q.platform.is.mobile"
              :filled="!$q.platform.is.mobile"
              mask="######"
              unmasked-value
              required
              :rules="[
                val => !!val || 'Digite o código de 6 dígitos',
                val => val.length === 6 || 'O código deve ter 6 dígitos'
              ]"
              class="q-mb-md"
              autofocus
              @keyup="autoVerificar"
            >
              <template v-slot:prepend>
                <q-icon name="vpn_key" />
              </template>
              <template v-slot:hint>
                Código de 6 dígitos do seu autenticador
              </template>
            </q-input>

            <!-- Temporizador -->
            <div class="q-mb-md">
              <div class="text-caption text-center text-grey-7">
                O código atualiza em: <span :class="{'text-negative': tempoRestante < 10}">{{ formatarTempo(tempoRestante) }}</span>
              </div>
              <q-linear-progress
                :value="tempoRestante / 30"
                :color="tempoRestante < 10 ? 'negative' : 'primary'"
                class="q-mt-xs"
              />
            </div>

            <!-- Botões -->
            <div class="row q-col-gutter-sm q-mb-sm">
              <div class="col-12">
                <q-btn
                  rounded
                  label="Verificar"
                  type="submit"
                  color="primary"
                  class="full-width"
                  :loading="loading"
                  :disable="loading || codigo.length !== 6"
                >
                  <template v-slot:loading>
                    <q-spinner-hourglass class="on-left" />
                    Verificando...
                  </template>
                </q-btn>
              </div>
            </div>

            <!-- Links auxiliares -->
            <div class="text-center">
              <q-btn
                label="Não consigo acessar meu autenticador"
                color="grey-7"
                flat
                no-caps
                size="sm"
                @click="abrirCodigosBackup"
              />
            </div>
          </q-card-section>
        </q-card>
      </q-form>
    </div>

    <!-- Modal para códigos de backup (separado) -->
    <q-dialog v-model="modalBackup" @hide="resetBackupForm">
      <q-card style="width: 400px; max-width: 90vw;">
        <q-bar class="bg-primary text-white">
          <div class="text-weight-bold">Usar Código de Backup</div>
          <q-space />
          <q-btn flat dense icon="close" v-close-popup />
        </q-bar>

        <q-card-section>
          <div class="text-body2 q-mb-md">
            Use um dos seus códigos de backup de 8 dígitos para acessar sua conta:
          </div>

          <q-input
            v-model="codigoBackup"
            label="Código de Backup (8 dígitos)"
            mask="########"
            unmasked-value
            :rules="[
              val => !!val || 'Digite o código de backup',
              val => val.length === 8 || 'O código de backup deve ter 8 dígitos'
            ]"
            class="q-mb-md"
            @keyup="autoVerificarBackup"
          >
            <template v-slot:prepend>
              <q-icon name="vpn_key" />
            </template>
          </q-input>

          <div class="text-caption text-grey-7 q-mb-md">
            <q-icon name="info" size="xs" class="q-mr-xs" />
            Cada código de backup só pode ser usado uma vez.
          </div>

          <div class="row q-col-gutter-sm">
            <div class="col-6">
              <q-btn
                label="Cancelar"
                color="grey-7"
                flat
                class="full-width"
                v-close-popup
              />
            </div>
            <div class="col-6">
              <q-btn
                label="Usar Código"
                color="primary"
                class="full-width"
                @click="usarCodigoBackup"
                :loading="loadingBackup"
                :disable="loadingBackup || codigoBackup.length !== 8"
              />
            </div>
          </div>
        </q-card-section>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script>
import { defineComponent } from 'vue'
import { storage } from '@/modules/utils'
import { extrairTokens } from '@/modules/auth-tokens'
import { useAuthStore } from '@/stores/auth-store'

export default defineComponent({
  name: 'VerificarTOTP',

  components: {},
  data: () => {
    return {
      codigo: '',
      codigoBackup: '',
      loading: false,
      loadingBackup: false,
      tempoRestante: 30,
      contador: null,
      usuarioLogin: '',
      pretoken: '',
      modalBackup: false
    }
  },

  methods: {
    async verificarCodigo() {
      if (this.codigo.length !== 6) {
        this.$q.notify({
          type: 'warning',
          message: 'Digite um código de 6 dígitos do seu autenticador'
        })
        return
      }

      try {
        this.loading = true

        const dados = {
          totp: this.codigo,
          pretoken: this.pretoken
        }

        const response = await this.$apiLogin.post('/auth/verify_totp', dados)

        if (response.data.success) {
          await this.completarLogin(response.data)
        } else {
          this.$q.notify({
            type: 'negative',
            message: response.data.msg || 'Código inválido'
          })
          this.codigo = ''
        }
      } catch (error) {
        console.error('Erro na verificação TOTP:', error)

        let errorMessage = 'Erro ao verificar código'
        if (error.response && error.response.data) {
          if (error.response.data.error && error.response.data.error.description) {
            errorMessage = error.response.data.error.description
          } else if (error.response.data.msg) {
            errorMessage = error.response.data.msg
          }
        }

        this.$q.notify({
          type: 'negative',
          message: errorMessage,
          timeout: 5000
        })

        this.codigo = ''
      } finally {
        this.loading = false
      }
    },

    async usarCodigoBackup() {
      if (this.codigoBackup.length !== 8) {
        this.$q.notify({
          type: 'warning',
          message: 'Digite um código de backup de 8 dígitos'
        })
        return
      }

      try {
        this.loadingBackup = true

        const dados = {
          totp: this.codigoBackup,
          pretoken: this.pretoken
        }

        const response = await this.$apiLogin.post('/auth/verify_totp', dados)

        if (response.data.success) {
          this.modalBackup = false
          await this.completarLogin(response.data)
        } else {
          this.$q.notify({
            type: 'negative',
            message: response.data.msg || 'Código de backup inválido ou já utilizado'
          })
          this.codigoBackup = ''
        }
      } catch (error) {
        console.error('Erro na verificação com código de backup:', error)

        const msg = error.response && error.response.data && error.response.data.msg;
        this.$q.notify({
          type: 'negative',
          message: msg || 'Erro ao verificar código de backup',
          timeout: 5000
        })

        this.codigoBackup = ''
      } finally {
        this.loadingBackup = false
      }
    },

    async completarLogin(data) {
      try {
        const store = useAuthStore()
        // Recuperar dados do usuário do storage temporário
        const tempUser = storage.getItem('temp_user_data')
        const tempPermitions = storage.getItem('temp_user_permitions')
        const tempMenus = storage.getItem('temp_user_menus')
        const tempConfig = storage.getItem('temp_user_config')
        const tempCooperativas = storage.getItem('temp_user_cooperativas')
        const force = storage.getItem('temp_force')

        if (!tempUser) {
          throw new Error('Dados da sessão não encontrados')
        }


        // A apiCli3 devolve os tokens em snake_case (token/refresh_token);
        // a api3 usa camelCase (accessToken/refreshToken). Sem eles a tela
        // abriria autenticada e cairia no login na primeira requisição.
        const { accessToken, refreshToken } = extrairTokens(data)
        if (!accessToken || !refreshToken) {
          throw new Error('Resposta de verificação sem tokens de acesso')
        }

        // Atualizar store
        store.isAuth = true
        store.user = tempUser
        store.permitions = tempPermitions
        store.menus = tempMenus
        store.config = tempConfig || null
        store.accessToken = accessToken
        store.refreshToken = refreshToken
        store.xCooperativas = tempCooperativas || []
        storage.set('Xcooperativas', store.xCooperativas)

        // Limpar dados temporários
        storage.remove('temp_user_data')
        storage.remove('temp_user_permitions')
        storage.remove('temp_user_menus')
        storage.remove('temp_user_config')
        storage.remove('temp_user_cooperativas')
        storage.remove('temp_force')
        storage.remove('pretoken')
        storage.remove('login')

        // Redirecionar conforme força da senha
        const location = force === 'FORTE' ? '/dashboard/index' : '/auth/alterasenha'
        this.$router.push(location)

      } catch (error) {
        console.error('Erro ao completar login:', error)
        this.$q.notify({
          type: 'negative',
          message: 'Erro ao processar login. Tente novamente.',
          timeout: 5000
        })
        this.$router.push('/auth/loginUser')
      }
    },

    abrirCodigosBackup() {
      this.modalBackup = true
      this.codigoBackup = ''
    },

    resetBackupForm() {
      this.codigoBackup = ''
      this.loadingBackup = false
    },

    voltarLogin() {
      // Limpar dados temporários e voltar para login
      storage.remove('temp_user_data')
      storage.remove('temp_user_permitions')
      storage.remove('temp_user_menus')
      storage.remove('temp_force')
      storage.remove('pretoken')
      storage.remove('login')

      this.$router.push('/auth/loginUser')
    },

    iniciarContador() {
      // Iniciar contador de 30 segundos
      this.tempoRestante = 30

      if (this.contador) {
        clearInterval(this.contador)
      }

      this.contador = setInterval(() => {
        this.tempoRestante--

        if (this.tempoRestante <= 0) {
          this.tempoRestante = 30
        }
      }, 1000)
    },

    formatarTempo(segundos) {
      return segundos.toString().padStart(2, '0')
    },

    autoVerificar() {
      // Verificar automaticamente quando o usuário digitar 6 dígitos
      if (this.codigo.length === 6 && !this.loading) {
        this.verificarCodigo()
      }
    },

    autoVerificarBackup() {
      // Verificar automaticamente quando o usuário digitar 8 dígitos no backup
      if (this.codigoBackup.length === 8 && !this.loadingBackup) {
        this.usarCodigoBackup()
      }
    },

    carregarDados() {
      this.usuarioLogin = storage.getItem('login') || ''
      this.pretoken = storage.getItem('pretoken') || ''

      if (!this.pretoken) {
        this.$q.notify({
          type: 'warning',
          message: 'Sessão inválida. Redirecionando...'
        })
        setTimeout(() => {
          this.$router.push('/auth/loginUser')
        }, 2000)
      }
    }
  },

  mounted() {
    this.carregarDados()
    this.iniciarContador()

    // Focar no campo de código
    setTimeout(() => {
      const inputs = document.querySelectorAll('input')
      if (inputs.length > 0) {
        inputs[0].focus()
      }
    }, 100)
  },

  beforeUnmount() {
    if (this.contador) {
      clearInterval(this.contador)
    }
  }
})
</script>

<style scoped>
.q-card {
  border-radius: 10px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.q-bar {
  border-radius: 10px 10px 0 0;
}

.q-btn {
  border-radius: 8px;
}

.q-linear-progress {
  height: 4px;
}
</style>
