<template>
  <q-page padding class="docs-input row items-center justify-center">
    <div style="width: 300px; max-width: 90vw;">
      <q-card>
        <q-bar class="bg-blue-grey text-white">
          <q-btn flat dense icon="arrow_back" @click="voltarLogin" />
          <q-space />
          <div class="text-weight-bold">
            Reenviar Código
          </div>
          <q-space />
        </q-bar>

        <q-card-section class="text-center q-pt-lg">
          <q-icon
            name="mail_outline"
            color="blue-grey"
            size="xl"
            class="q-mb-md"
          />

          <div class="text-h6 q-mb-sm">Reenviar Código</div>

          <div class="text-body2 text-grey-7 q-mb-lg">
            Digite seu e-mail para reenviar o código de validação
          </div>

          <q-form
            ref="formReenvio"
            @submit="solicitarReenvio"
          >
            <q-input
              v-model="email"
              label="Seu E-mail *"
              :dense="!$q.platform.is.mobile"
              :filled="!$q.platform.is.mobile"
              type="email"
              required
              :rules="[
                val => !!val || 'Digite seu e-mail',
                val => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) || 'E-mail inválido'
              ]"
              class="q-mb-lg"
            >
              <template v-slot:prepend>
                <q-icon name="email" />
              </template>
            </q-input>

            <q-btn
              label="Enviar Código"
              type="submit"
              color="primary"
              class="full-width"
              :loading="loading"
              :disable="loading"
            />
          </q-form>

          <div class="row justify-center q-mt-lg">
            <q-btn
              label="Voltar para Login"
              color="grey-7"
              flat
              no-caps
              size="sm"
              @click="voltarLogin"
            />
          </div>
        </q-card-section>
      </q-card>
    </div>
  </q-page>
</template>

<script>
import { defineComponent, ref } from 'vue'

export default defineComponent({
  name: 'ReenviarToken',
  data: () => {
    return {
      email: '',
      loading: false
    }
  },

  methods: {
    async solicitarReenvio() {
      try {
        this.loading = true

        const dados = {
          email: this.email.toLowerCase().trim()
        }

        const response = await this.$apiLogin.post('/auth/reenviar-token', dados)

        if (response.data.success) {
          this.$q.notify({
            type: 'positive',
            message: response.data.message
          })

          // Redirecionar para validação
          this.$router.push({
            name: 'validarCadastro',
            query: { email: this.email }
          })
        } else {
          this.$q.notify({
            type: 'negative',
            message: response.data.msg || 'Erro ao reenviar código'
          })
        }
      } catch ({response}) {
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
        this.loading = false
      }
    },

    voltarLogin() {
      this.$router.push('/auth/loginUser')
    }
  },

  mounted() {
    // Preencher email da query string se disponível
    if (this.$route.query.email) {
      this.email = this.$route.query.email
    }

    // Focar no campo de email
    setTimeout(() => {
      const inputs = document.querySelectorAll('input')
      if (inputs.length > 0) {
        inputs[0].focus()
      }
    }, 100)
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
