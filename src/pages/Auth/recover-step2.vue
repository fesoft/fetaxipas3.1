<template>
  <q-page padding class="docs-input row items-center justify-center">
    <div style="width: 300px; max-width: 90vw;" @keydown.enter="login">
      <q-form
      ref="myForm"
      autocorrect="off"
      autocapitalize="off"
      autocomplete="off"
      spellcheck="false"
      @submit="login"
      >
      <q-card>
        <q-bar class="bg-primary text-white rounded-top-bar">
            <q-btn flat dense icon="arrow_back" @click="$router.go(-1)" />
            <q-space />
            <div class="text-weight-bold">
              {{title}}
            </div>
            <q-space />
          </q-bar>
        <q-card-section class="q-col-gutter-xs">
          <app-input autofocus v-model="form.totp" label="Código" required></app-input>
        </q-card-section>
        <q-card-actions align="center">
           <q-btn rounded label="Continuar" type="submit" color="positive" size="sm"></q-btn>
        </q-card-actions>
      </q-card>
    </q-form>
  </div>
</q-page>
</template>

<script>
import { defineComponent, ref } from 'vue'
import { storage } from '@/modules/utils'
import AppInput from '@/components/AppInput.vue'

export default defineComponent({
  name: 'RecoverStep2',
  components: {
    AppInput
  },
  data: () => {
    return {
      title: 'Recuperar Senha',
      form: {
        totp: '',
        pretoken: ''
      },
      formDialog: false,
      isPassword: true,
    }
  },
  methods:{
    login() {
      const pretoken = storage.getItem('pretoken');
      // Sem pretoken não há como continuar o fluxo de recuperação
      if (!pretoken) {
        this.$q.notify({ type: 'warning', message: 'Sessão de recuperação expirada. Recomece o processo.' });
        this.$router.replace('/auth/recoverStep1');
        return;
      }
      let credential = {
        totp: this.form.totp,
        pretoken: pretoken,
        tipo: import.meta.env.APP_TIPO_LOGIN
      };
      this.$apiLogin.post(`/auth/recover_step2`, credential)
      .then(({data}) => {
          if (!data?.user?.pretoken) {
            this.$q.notify({ type: 'warning', message: 'Resposta inesperada do servidor. Tente novamente.' });
            return;
          }
          storage.set('pretoken', data.user.pretoken);
          storage.set('usuario', data.user.usuario || data.user.login || '');
          this.$router.push('/auth/recoverStep3');
      })
      .catch((error) => {
          const msg = error.response && error.response.data && error.response.data.msg;
          this.$q.notify({ type: 'negative', message: msg || 'Ocorreu um erro ao tentar recuperar a senha. Tente novamente mais tarde.' });
        })
    }
  }
}
)
</script>
