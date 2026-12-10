<template>
  <q-page padding class="row justify-center">
    <div>
      <q-form
      ref="myForm"
      autocorrect="off"
      autocapitalize="off"
      autocomplete="off"
      spellcheck="false"
      @submit="save"
      >
      <q-card class="q-mt-md q-mr-sm">
        <q-bar class="bg-primary text-white rounded-top-bar">
            <q-btn flat dense icon="arrow_back" @click="voltarLogin" />
            <q-space />
            <div class="text-weight-bold">
              {{ title}}
            </div>
            <q-space />
          </q-bar>

        <q-card-section class="q-col-gutter-xs">
          <app-input col="12" v-model="form.usuario" readonly label="Usuário"></app-input>
          <app-input col="12" v-model="form.senha_nova" label="Nova senha" type="password" required minlength="10" maxlength="60" :hint="verificarForcaSenha(form.senha_nova, form.usuario)"></app-input>
          <app-input col="12" v-model="form.senha_confirmacao" label="Confirmação" type="password" required minlength="10" maxlength="60"></app-input>
          <app-senha-criterios :senha="form.senha_nova" :usuario="form.usuario" />
        </q-card-section>
        <q-card-actions align="center">
          <q-btn
          rounded
          type="submit"
          size="sm"
          label="Salvar"
          color="positive"
          placeholder
          />
        </q-card-actions>
      </q-card>
    </q-form>
  </div>
</q-page>
</template>

<script>
import { defineComponent, ref } from 'vue'
import { verificarForcaSenha, storage } from '@/modules/utils'
import AppInput from '@/components/AppInput.vue'
import AppSenhaCriterios from '@/components/AppSenhaCriterios.vue'

export default defineComponent({
  name: 'RecoverStep3',
  components: {
    AppInput,
    AppSenhaCriterios
  },
  data: () => {
    return {
      title: 'Alteração de senha',
      form: {
        usuario: '',
        senha_nova: '',
        senha_confirmacao: '',
        pretoken: ''
      },
      verificarForcaSenha
    }
  },
  methods:{
    voltarLogin() {
      this.$router.push({name: 'loginUser'});
    },
    save() {
      const usuario = (this.form.usuario || '').trim();
      if (!usuario) {
        this.$q.notify({ type: 'warning', message: 'Usuário não identificado. Faça o login novamente.' });
        this.$router.push('/auth/loginUser');
        return;
      }
      if (!this.form.pretoken) {
        this.$q.notify({ type: 'warning', message: 'Sessão de recuperação expirada. Recomece o processo.' });
        this.$router.replace('/auth/recoverStep1');
        return;
      }
      if (this.form.senha_nova !== this.form.senha_confirmacao) {
        this.$q.notify({ type: 'negative', message: 'As senhas não conferem.' });
        return;
      }
      let forca = verificarForcaSenha(this.form.senha_nova, usuario);
      if(forca == 'FORTE'){
        let credential = {
          pretoken: this.form.pretoken,
          usuario: usuario,
          senha_nova: this.form.senha_nova,
          senha_confirmacao: this.form.senha_confirmacao
        }
        this.$apiLogin.put(`/auth/recover_step3`, credential)
        .then(({data}) => {
          // Só confirma sucesso (e limpa o storage) quando o backend aceitou.
          if (data && data.success) {
            this.$q.notify({
              message: 'Senha alterada com sucesso',
              type: 'positive',
              onDismiss: () => {
                storage.clear();
                this.$router.push({name: 'loginUser'});
              }
            })
          } else {
            this.$q.notify({
              message: (data && data.msg) || 'Ocorreu um erro ao tentar alterar a senha. Tente novamente mais tarde.',
              type: 'negative',
            })
          }
        })
         .catch((error) => {
          this.disable = false;
          const msg = error.response && error.response.data && error.response.data.msg;
          this.$q.notify({ type: 'negative', message: msg || 'Ocorreu um erro ao tentar alterar a senha. Tente novamente mais tarde.' });
        })
      } else {
        this.$q.notify({
          message: 'Digite uma senha forte!',
          type: 'negative',
        })
      }
    }
  },
  mounted () {
    this.form.pretoken = storage.getItem('pretoken') || '';
    this.form.usuario = storage.getItem('usuario') || storage.getItem('login') || '';
    if (!this.form.usuario) {
      this.$q.notify({ type: 'warning', message: 'Usuário não identificado. Faça o login novamente.' });
      this.$router.replace('/auth/loginUser');
    }
  }
}
)
</script>

<style>
/* Modo escuro */
.body--dark input:-webkit-autofill,
.body--dark input:-webkit-autofill:hover,
.body--dark input:-webkit-autofill:focus,
.body--dark input:-webkit-autofill:active {
  -webkit-box-shadow: 0 0 0 30px #2f2e2e inset !important;
  -webkit-text-fill-color: white !important;
}

/* Modo claro */
.body--light input:-webkit-autofill,
.body--light input:-webkit-autofill:hover,
.body--light input:-webkit-autofill:focus,
.body--light input:-webkit-autofill:active {
  -webkit-box-shadow: 0 0 0 30px #f2f2f2 inset !important;
  -webkit-text-fill-color: #121212 !important;
}
</style>
