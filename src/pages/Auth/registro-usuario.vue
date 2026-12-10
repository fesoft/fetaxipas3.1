<template>
  <q-page padding class="docs-input row items-center justify-center">
    <div style="width: 400px; max-width: 90vw;" @keydown.enter="registrar">
      <q-form
        ref="formRegistro"
        autocorrect="off"
        autocapitalize="off"
        autocomplete="off"
        spellcheck="false"
        @submit="registrar"
      >
        <q-card>
          <q-bar class="bg-primary text-white">
            <q-btn flat dense icon="arrow_back" @click="voltarLogin" />
            <q-space />
            <div class="text-weight-bold">
              Novo Cadastro
            </div>
            <q-space />
          </q-bar>

          <q-card-section class="q-col-gutter-md">
            <!-- Nome fantasia empresa -->
            <q-input
              autofocus
              stack-label
              :dense="!$q.platform.is.mobile"
              :filled="!$q.platform.is.mobile"
              hide-bottom-space
              v-model="form.nome_parceiro"
              label="Nome Empresa *"
              required
              :rules="[val => !!val || 'Campo obrigatório']"
            >
            </q-input>
            <!-- Nome contato -->
            <q-input
              autofocus
              stack-label

              :dense="!$q.platform.is.mobile"
              :filled="!$q.platform.is.mobile"
              hide-bottom-space
              v-model="form.nome"
              label="Nome Contato *"
              required
              :rules="[val => !!val || 'Campo obrigatório']"
            >
            </q-input>

            <!--Cnpj parceiro -->
            <app-input-cnpj
              autofocus
              stack-label
              :dense="!$q.platform.is.mobile"
              :filled="!$q.platform.is.mobile"
              hide-bottom-space
              v-model="form.cnpj_parceiro"
              label="CNPJ Empresa *"
              required
              :rules="[val => !!val || 'Campo obrigatório']"
            >
            </app-input-cnpj>


            <!-- Email -->
            <q-input
              stack-label
              :dense="!$q.platform.is.mobile"
              :filled="!$q.platform.is.mobile"
              hide-bottom-space
              v-model="form.email"
              label="E-mail *"
              type="email"
              required
              :rules="[
                val => !!val || 'Campo obrigatório',
                val => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) || 'E-mail inválido'
              ]"
            >
            </q-input>

            <!-- Telegram -->
            <q-input
              stack-label
              required
              :dense="!$q.platform.is.mobile"
              :filled="!$q.platform.is.mobile"
              hide-bottom-space
              v-model="form.telegram"
              label="WhatsApp*"
              :rules="[
                val => !!val || 'Campo obrigatório',
                val => val.length >= 11 || 'Mínimo 11 caracteres'
              ]"
            >
            </q-input>

            <!-- Senha -->
            <q-input
              stack-label
              :dense="!$q.platform.is.mobile"
              :filled="!$q.platform.is.mobile"
              hide-bottom-space
              v-model="form.senha"
              label="Senha *"
              :type="isPassword ? 'password' : 'text'"
              required
              :rules="[
                val => !!val || 'Campo obrigatório',
                val => val.length >= 10 || 'Mínimo 10 caracteres'
              ]"
            >
              <template v-slot:append>
                <q-icon
                  :name="isPassword ? 'visibility_off' : 'visibility'"
                  class="cursor-pointer"
                  @click="isPassword = !isPassword"
                />
              </template>
              <template v-slot:hint>
                Mínimo 10 caracteres
              </template>
            </q-input>

            <!-- Confirmar Senha -->
            <q-input
              stack-label

              :dense="!$q.platform.is.mobile"
              :filled="!$q.platform.is.mobile"
              hide-bottom-space
              v-model="form.senhaConfirmacao"
              label="Confirmar Senha *"
              :type="isConfirmPassword ? 'password' : 'text'"
              required
              :rules="[
                val => !!val || 'Campo obrigatório',
                val => val === form.senha || 'As senhas não conferem'
              ]"
            >
              <template v-slot:append>
                <q-icon
                  :name="isConfirmPassword ? 'visibility_off' : 'visibility'"
                  class="cursor-pointer"
                  @click="isConfirmPassword = !isConfirmPassword"
                />
              </template>
            </q-input>

            <!-- Termos e Condições -->
            <q-checkbox
              v-model="aceitouTermos"
              label="Aceito os Termos e Condições de Uso"
              :rules="[val => !!val || 'Você deve aceitar os termos']"
            />
          </q-card-section>

          <q-card-actions class="justify-center row q-px-md q-pb-md">
            <q-btn
                label="Ler termos de uso"
                color="grey-7"
                flat
                no-caps
                size="sm"
                @click="abrirTermos"
              />
            <q-btn
              label="Cadastrar"
              type="submit"
              color="positive"
              size="md"
              class="col-12"
              :loading="loading"
              :disable="loading"
            >
              <template v-slot:loading>
                <q-spinner-hourglass class="on-left" />
                Processando...
              </template>
            </q-btn>

            <div class="col-12 text-center q-mt-md">
              <q-btn
                label="Já tenho uma conta"
                color="grey-7"
                flat
                no-caps
                size="sm"
                @click="voltarLogin"
              />
            </div>
          </q-card-actions>
        </q-card>
      </q-form>
    </div>

    <!-- Modal de Termos -->
    <q-dialog v-model="modalTermos">
      <q-card style="width: 700px; max-width: 80vw;">
        <q-bar class="bg-primary text-white">
          <div class="text-weight-bold">Termos e Condições de Uso</div>
          <q-space />
          <q-btn flat dense icon="close" v-close-popup />
        </q-bar>

        <q-card-section class="scroll" style="max-height: 70vh;">
          <div class="text-body1 q-mb-md">
            <h6>1. Aceitação dos Termos</h6>
            <p>Ao se cadastrar no FETAXI, você concorda com estes termos e condições.</p>

            <h6>2. Uso da Conta</h6>
            <p>Você é responsável por manter a confidencialidade de sua senha.</p>

            <h6>3. Privacidade</h6>
            <p>Seus dados serão utilizados conforme nossa Política de Privacidade.</p>

            <h6>4. Responsabilidades</h6>
            <p>É proibido o uso da plataforma para atividades ilegais.</p>

            <h6>5. Alterações</h6>
            <p>Podemos alterar estes termos a qualquer momento.</p>
          </div>
        </q-card-section>

        <q-card-actions align="center">
          <q-btn label="Fechar" color="positive" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script>
import { defineComponent, ref } from 'vue'
import AppInputCnpj from '@/components/AppInputCnpj.vue';
import { storage } from '@/modules/utils'

export default defineComponent({
  name: 'RegistroUsuario',
  components: {
    AppInputCnpj
  },
  data: () => {
    return {
      form: {
        nome_fantasia: '',
        cnpj_parceiro: '',
        nome: '',
        email: '',
        telegram: '',
        senha: '',
        senhaConfirmacao: '',
        tipo: import.meta.env.APP_TIPO_LOGIN || 'Painel'
      },
      loading: false,
      isPassword: true,
      isConfirmPassword: true,
      aceitouTermos: false,
      modalTermos: false
    }
  },

  methods: {
    async registrar() {
      try {
        if (!this.aceitouTermos) {
          this.$q.notify({
            type: 'warning',
            message: 'Você deve aceitar os termos e condições'
          })
          return
        }

        this.loading = true

        // Preparar dados para envio
        const dados = {
          nome: this.form.nome.trim(),
          nome_parceiro: this.form.nome_parceiro.trim(),
          cnpj_parceiro: this.form.cnpj_parceiro.trim(),
          email: this.form.email.toLowerCase().trim(),
          telegram: this.form.telegram ? this.form.telegram.trim() : null,
          senha: this.form.senha,
          senha_confirmacao: this.form.senhaConfirmacao,
          tipo: this.form.tipo
        }

        // Chamar API de registro
        const response = await this.$apiLogin.post('/auth/registrar', dados)

        if (response.data?.ativo === false) {
         // Redirecionar para tela de validação
          this.$router.push({
            name: 'validarCadastro',
            query: { email: response.data.user.email }
          })
          return
        }

        if (response.data.success) {
          // Armazenar pretoken para validação
          storage.set('registro_pretoken', response.data.user.pretoken)
          storage.set('registro_email', response.data.user.email)

          this.$q.notify({
            type: 'positive',
            message: response.data.msg,
            timeout: 5000
          })

          // Redirecionar para tela de validação
          this.$router.push({
            name: 'validarCadastro',
            query: { email: response.data.user.email }
          })
        } else {
          this.$q.notify({
            type: 'negative',
            message: response.data.msg || 'Erro ao realizar cadastro'
          })
        }
      } catch ({response}) {
        console.error('Erro no registro:', response)
        let errorMessage = 'Erro ao realizar cadastro'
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
    },

    abrirTermos() {
      this.modalTermos = true
    }
  },

  mounted() {
    // Focar no primeiro campo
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

/* Responsividade para mobile */
@media (max-width: 600px) {
  .q-page {
    padding: 16px;
  }

  .q-card {
    border-radius: 8px;
  }
}
</style>
