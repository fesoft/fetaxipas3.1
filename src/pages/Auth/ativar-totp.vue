<template>
  <q-page padding class="docs-input row items-center justify-center">
    <div style="width: 400px; max-width: 90vw;">
      <q-form
        ref="formAtivacao"
        autocorrect="off"
        autocapitalize="off"
        autocomplete="off"
        spellcheck="false"
        @submit="verificarCodigo"
      >
        <q-card>
          <q-bar class="bg-primary text-white">
            <q-btn flat dense icon="arrow_back" @click="voltarPerfil" />
            <q-space />
            <div class="text-weight-bold">
              Ativar Autenticação em Dois Fatores (2FA)
            </div>
            <q-space />
          </q-bar>

          <q-card-section class="text-center q-pt-lg">
            <!-- Passo 1: QR Code -->
            <template v-if="passo === 1">
              <q-icon name="qr_code_scanner" color="primary" size="xl" class="q-mb-md" />
              <div class="text-h6 q-mb-sm">Escaneie o QR Code</div>
              <div class="text-body2 text-grey-7 q-mb-lg">
                Use um aplicativo autenticador (Google Authenticator, Authy, etc.) para escanear o código abaixo.
              </div>

              <!-- QR Code -->
              <div class="row justify-center q-mb-lg">
                <div v-if="qrCodeUrl" class="q-pa-sm bg-white rounded-borders">
                  <q-img :src="qrCodeUrl" width="200px" height="200px" />
                </div>
                <div v-else class="text-center">
                  <q-spinner-gears color="primary" size="2em" />
                  <div class="text-caption q-mt-sm">Gerando QR Code...</div>
                </div>
              </div>

              <!-- Segredo em texto -->
              <div class="text-left q-mb-lg">
                <div class="text-caption text-grey-7">Ou insira manualmente:</div>
                <div class="text-weight-medium text-body1" @click="copiarSegredo">
                  {{ segredoFormatado }}
                  <q-icon name="content_copy" size="xs" class="cursor-pointer q-ml-xs" />
                </div>
                <div class="text-caption text-grey-7 q-mt-xs">
                  Clique para copiar
                </div>
              </div>

              <!-- Instruções -->
              <q-expansion-item
                label="Instruções"
                icon="help"
                class="q-mb-lg"
              >
                <div class="text-left q-pa-sm">
                  <ol class="q-pl-md" style="list-style-type: decimal;">
                    <li>Abra seu aplicativo autenticador</li>
                    <li>Toque em "+" ou "Adicionar conta"</li>
                    <li>Escaneie o QR Code acima ou insira o código manualmente</li>
                    <li>Após adicionar, você verá um código de 6 dígitos que muda a cada 30 segundos</li>
                  </ol>
                </div>
              </q-expansion-item>

              <q-btn
                rounded
                label="Já escaneei, continuar"
                color="primary"
                @click="passo = 2"
                :disable="!qrCodeUrl"
              />
            </template>

            <!-- Passo 2: Verificar Código -->
            <template v-else-if="passo === 2">
              <q-icon name="vpn_key" color="primary" size="xl" class="q-mb-md" />
              <div class="text-h6 q-mb-sm">Verificar Código</div>
              <div class="text-body2 text-grey-7 q-mb-lg">
                Digite o código de 6 dígitos gerado pelo seu aplicativo autenticador.
              </div>

              <q-input
                v-model="codigoVerificacao"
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
                class="q-mb-lg"
                autofocus
              >
                <template v-slot:prepend>
                  <q-icon name="lock" />
                </template>
              </q-input>

              <div class="row q-col-gutter-sm">
                <div class="col-6">
                  <q-btn
                    rounded
                    label="Voltar"
                    color="grey-7"
                    class="full-width"
                    @click="passo = 1"
                  />
                </div>
                <div class="col-6">
                  <q-btn
                    rounded
                    label="Ativar"
                    type="submit"
                    color="primary"
                    class="full-width"
                    :loading="loading"
                    :disable="loading"
                  />
                </div>
              </div>
            </template>

            <!-- Passo 3: Sucesso -->
            <template v-else-if="passo === 3">
              <q-icon name="check_circle" color="positive" size="xl" class="q-mb-md" />
              <div class="text-h6 q-mb-sm">Ativação Concluída!</div>
              <div class="text-body2 text-grey-7 q-mb-lg">
                A autenticação em dois fatores foi ativada com sucesso para sua conta.
              </div>

              <div class="text-left q-mb-lg">
                <div class="text-weight-medium">Códigos de Backup:</div>
                <div class="text-caption text-grey-7 q-mb-xs">
                  Guarde estes códigos em um local seguro. Eles podem ser usados para acessar sua conta caso você perca o acesso ao autenticador.
                </div>
                <div class="q-pa-sm rounded-borders">
                  <div v-for="(codigo, index) in codigosBackup" :key="index" class="text-center text-body2 q-py-xs">
                    {{ codigo }}
                  </div>
                </div>
              </div>

              <q-btn
                rounded
                label="Concluir"
                color="primary"
                @click="voltarPerfil"
              />
            </template>
          </q-card-section>
        </q-card>
      </q-form>
    </div>
  </q-page>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'AtivarTOTP',
  data: () => {
    return {
      passo: 1, // 1 = QR Code, 2 = Verificação, 3 = Sucesso
      segredo: '',
      segredoFormatado: '',
      qrCodeUrl: '',
      codigoVerificacao: '',
      codigosBackup: [],
      loading: false
    }
  },

  methods: {
    async gerarSegredo() {
      try {
        this.loading = true

        const response = await this.$api.post('/totp/gerar-segredo')

        if (response.data.success) {
          this.segredo = response.data.segredo
          this.segredoFormatado = this.formatarSegredo(response.data.segredo)
          this.qrCodeUrl = response.data.qr_code

          this.$q.notify({
            type: 'positive',
            message: 'QR Code gerado com sucesso',
            timeout: 3000
          })
        } else {
          this.$q.notify({
            type: 'negative',
            message: response.data.message || 'Erro ao gerar segredo TOTP'
          })
        }
      } catch (error) {
        console.error('Erro ao gerar segredo:', error)

        let errorMessage = 'Erro ao gerar segredo TOTP'
        if (error.response && error.response.data) {
          if (error.response.data.error && error.response.data.error.description) {
            errorMessage = error.response.data.error.description
          } else if (error.response.data.message) {
            errorMessage = error.response.data.message
          }
        }

        this.$q.notify({
          type: 'negative',
          message: errorMessage
        })
      } finally {
        this.loading = false
      }
    },

    formatarSegredo(segredo) {
      return segredo.match(/.{1,4}/g).join(' ')
    },

    copiarSegredo() {
      navigator.clipboard.writeText(this.segredo).then(() => {
        this.$q.notify({
          type: 'positive',
          message: 'Segredo copiado para a área de transferência',
          timeout: 2000
        })
      })
    },

    async verificarCodigo() {
      try {
        this.loading = true

        const dados = {
          segredo: this.segredo,
          codigo: this.codigoVerificacao
        }

        const response = await this.$api.post('/totp/ativar', dados)

        if (response.data.success) {
          this.codigosBackup = response.data.codigos_backup || []
          this.passo = 3
          this.$q.notify({
            type: 'positive',
            message: 'Autenticação em dois fatores ativada com sucesso!',
            timeout: 5000
          })
        } else {
          this.$q.notify({
            type: 'negative',
            message: response.data.msg || 'Código inválido ou expirado'
          })
        }
      } catch (error) {
        console.error('Erro ao ativar TOTP:', error)

        const msg = error.response && error.response.data && error.response.data.msg;
        this.$q.notify({
          type: 'negative',
          message: msg || 'Erro ao ativar autenticação em dois fatores'
        })
      } finally {
        this.loading = false
      }
    },

    voltarPerfil() {
      this.$router.push('/dashboard/index')
    }
  },

  mounted() {
    this.gerarSegredo()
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
