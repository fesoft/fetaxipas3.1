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
          <div class="text-weight-bold justify-center">{{title}}</div>
        </q-bar>
        <q-card-section class="q-col-gutter-xs">
          <app-input col="12" v-model="form.usuario" readonly label="Usuário"></app-input>
          <app-input col="12" autofocus v-model="form.senha" label="Senha atual" type="password" required></app-input>
          <app-input col="12" v-model="form.senha_nova" label="Nova senha" type="password" required minlength="10" maxlength="60" :hint="verificarForcaSenha(form.senha_nova, form.usuario)"></app-input>
          <app-input col="12" v-model="form.senha_confirmacao" label="Confirmação" type="password" required minlength="10" maxlength="60"></app-input>
          <app-senha-criterios :senha="form.senha_nova" :usuario="form.usuario" />
        </q-card-section>
        <q-card-actions class="justify-center">
          <q-btn
          type="submit"
          size="sm"
          label="Salvar"
          color="positive"
          placeholder
          rounded
          />
        </q-card-actions>
      </q-card>
    </q-form>
  </div>
</q-page>
</template>

<script>
import { notifyApiError } from '@/modules/api-error'
import { defineComponent, ref } from 'vue'
import { verificarForcaSenha, storage } from '@/modules/utils'
import AppInput from '@/components/AppInput.vue'
import AppSenhaCriterios from '@/components/AppSenhaCriterios.vue'
import { useAuthStore } from '@/stores/auth-store';

export default defineComponent({
  name: 'AlterarSenha',
  components: {
    AppInput,
    AppSenhaCriterios
  },
  data: () => {
    return {
      form: {
        usuario: '',
        senha: '',
        senha_nova: '',
        senha_confirmacao: ''
      },
      verificarForcaSenha
    }
  },
  methods:{
    save() {
      const usuario = (this.form.usuario || '').trim();
      if (!usuario) {
        this.$q.notify({ type: 'warning', message: 'Usuário não identificado. Faça o login novamente.' });
        this.$router.push('/auth/loginUser');
        return;
      }
      if (this.form.senha_nova !== this.form.senha_confirmacao) {
        this.$q.notify({ type: 'negative', message: 'As senhas não conferem.' });
        return;
      }
      let forca = verificarForcaSenha(this.form.senha_nova, usuario);
      if(forca == 'FORTE'){
        let credential = {
          usuario: usuario,
          senha: this.form.senha,
          senha_nova: this.form.senha_nova,
          senha_confirmacao: this.form.senha_confirmacao
        }
        this.$api.put('/alterar_senha', credential)
        .then(({data}) => {
          if (data.success ) {
            this.$q.notify({
              message: 'Senha alterada com sucesso',
              type: 'positive',
              onDismiss: () => {
                storage.clear();
                this.$nextTick(() => this.$router.push({name: 'loginUser'}));
              }
            })
          }
          else {
            this.$q.notify({
              message: data.msg,
              type: 'negative',
            })
          }
        })
        .catch((error) => notifyApiError(this, error, 'Erro ao alterar a senha.'))
      } else {
        this.$q.notify({
          message: 'Digite uma senha forte!',
          type: 'negative',
        })
      }
    }
  },
  computed: {
    title () {
      return this.$route.meta.title
    }
  },
  mounted () {
    const user = useAuthStore().user;
    this.form.usuario = (user && user.login) || '';
    if (!this.form.usuario) {
      this.$q.notify({ type: 'warning', message: 'Usuário não identificado. Faça o login novamente.' });
      this.$router.replace({ name: 'loginUser' });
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
