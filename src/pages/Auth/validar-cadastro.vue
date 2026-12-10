<template>
  <q-page padding class="docs-input row items-center justify-center">
    <div style="width: 300px; max-width: 90vw;">
      <q-card>
        <q-bar class="bg-secondary text-white">
          <q-btn flat dense icon="arrow_back" @click="voltarRegistro" />
          <q-space />
          <div class="text-weight-bold">
            Validar Cadastro
          </div>
          <q-space />
        </q-bar>

        <q-card-section class="text-center q-pt-lg">
          <q-icon
            name="mail"
            color="primary"
            size="xl"
            class="q-mb-md"
          />

          <div class="text-h6 q-mb-sm">Verifique seu E-mail</div>

          <div class="text-body2 text-grey-7 q-mb-lg">
            Enviamos um código de validação para:<br>
            <strong>{{ email }}</strong>
          </div>

          <q-form
            ref="formValidacao"
            @submit="validarCodigo"
          >
            <!-- Código de Validação -->
            <q-input
              v-model="codigo"
              label="Código de Validação *"
              :dense="!$q.platform.is.mobile"
              :filled="!$q.platform.is.mobile"
              mask="########"
              unmasked-value
              required
              :rules="[val => !!val || 'Digite o código recebido']"
              class="q-mb-md"
            >
              <template v-slot:prepend>
                <q-icon name="vpn_key" />
              </template>
            </q-input>

            <div class="row q-col-gutter-sm">
              <div class="col-8">
                <q-btn
                  label="Validar"
                  type="submit"
                  color="positive"
                  class="full-width"
                  :loading="loadingValidacao"
                  :disable="loadingValidacao || !codigo"
                />
              </div>
              <div class="col-4">
                <q-btn
                  label="Reenviar"
                  color="positive"
                  class="full-width"
                  @click="reenviarCodigo"
                  :loading="loadingReenvio"
                  :disable="loadingReenvio"
                />
              </div>
            </div>
          </q-form>

          <!-- Contador para reenvio -->
          <div v-if="tempoRestante > 0" class="text-caption text-grey-7 q-mt-md">
            Aguarde {{ formatarTempo(tempoRestante) }} para reenviar
          </div>

          <!-- Dica -->
          <div class="text-caption text-grey-7 q-mt-lg">
            <q-icon name="info" size="xs" class="q-mr-xs" />
            O código é válido por 24 horas
          </div>
        </q-card-section>
      </q-card>
    </div>
  </q-page>
</template>

<script>
import { defineComponent } from 'vue'
import { storage } from '@/modules/utils'

export default defineComponent({
  name: 'ValidarCadastro',

  data: () => {
    return {
      codigo: '',
      email: '',
      pretoken: '',
      loadingValidacao: false,
      loadingReenvio: false,
      tempoRestante: 0,
      contador: null
    }
  },

  methods: {
    async validarCodigo() {
      try {
        if (!this.codigo || this.codigo.length !== 6) {
          this.$q.notify({
            type: 'warning',
            message: 'Digite o código completo (6 dígitos)'
          })
          return
        }

        this.loadingValidacao = true

        const dados = {
          token: this.codigo,
          pretoken: this.pretoken
        }

        const response = await this.$apiLogin.post('/auth/validar-cadastro', dados)

        if (response.data.success) {
          this.$q.notify({
            type: 'positive',
            message: response.data.msg,
            timeout: 3000
          })

          // Limpar dados de registro
          storage.remove('registro_pretoken')
          storage.remove('registro_email')

          // Redirecionar para login após 2 segundos
          setTimeout(() => {
            this.$router.push('/auth/loginUser')
          }, 2000)
        } else {
          this.$q.notify({
            type: 'negative',
            message: response.data.msg || 'Erro ao validar código'
          })
        }
      } catch (error) {
        console.error('Erro na validação:', error)

        let errorMessage = 'Erro ao validar código'
        if (error.response && error.response.data && error.response.data.msg) {
          errorMessage = error.response.data.msg
        }

        this.$q.notify({
          type: 'negative',
          message: errorMessage
        })
      } finally {
        this.loadingValidacao = false
      }
    },

    async reenviarCodigo() {
      try {
        this.loadingReenvio = true

        const dados = {
          email: this.email
        }

        const response = await this.$apiLogin.post('/auth/reenviar-token', dados)

        if (response.data.success) {
          this.$q.notify({
            type: 'positive',
            message: response.data.msg
          })

          // Reiniciar contador (30 segundos)
          this.iniciarContador(30)
        } else {
          this.$q.notify({
            type: 'negative',
            message: response.data.msg || 'Erro ao reenviar código'
          })
        }
      } catch ({ response }) {
        console.error('Erro ao reenviar:', response)

        let errorMessage = 'Erro ao reenviar código'
        if (response && response.data && response.data.msg) {
          errorMessage = response.data.msg
        }

        this.$q.notify({
          type: 'negative',
          message: errorMessage
        })
      } finally {
        this.loadingReenvio = false
      }
    },

    voltarRegistro() {
      this.$router.push('/auth/registro')
    },

    iniciarContador(segundos) {
      this.tempoRestante = segundos

      if (this.contador) {
        clearInterval(this.contador)
      }

      this.contador = setInterval(() => {
        if (this.tempoRestante > 0) {
          this.tempoRestante--
        } else {
          clearInterval(this.contador)
        }
      }, 1000)
    },

    formatarTempo(segundos) {
      const minutos = Math.floor(segundos / 60)
      const segs = segundos % 60
      return `${minutos}:${segs.toString().padStart(2, '0')}`
    },

    carregarDados() {
      // Pegar email da query string ou do storage
      this.email = this.$route.query.email || storage.getItem('registro_email') || ''
      this.pretoken = storage.getItem('registro_pretoken') || ''

      if (!this.email || !this.pretoken) {
        this.$q.notify({
          type: 'warning',
          message: 'Dados de registro não encontrados'
        })
        this.$router.push('/auth/registro')
      }

      // Iniciar contador (30 segundos para primeiro reenvio)
      this.iniciarContador(30)
    }
  },

  mounted() {
    this.carregarDados()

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
</style>
