<template>
  <q-page padding class="docs-input row items-center justify-center">
    <div style="width: 300px; max-width: 90vw;" @keydown.enter="loginUser">
      <q-form ref="myForm" autocorrect="off" autocapitalize="off" autocomplete="off" spellcheck="false"
        @submit="loginUser">
        <q-card>
          <q-bar class="bg-primary text-white rounded-top-bar">
            <q-space />
            <div class="text-weight-bold">
              {{ title }}
            </div>
            <q-space />
          </q-bar>
          <q-card-section class="q-col-gutter-xs">
            <app-input autofocus v-model="form.usuario" label="Usuário *" required>
            </app-input>
          </q-card-section>
          <q-card-actions class="justify-center row">
            <q-btn rounded label="Continuar" type="submit" color="positive" size="sm" :disable="disable"
              class="col-12"></q-btn>
          </q-card-actions>
        </q-card>
      </q-form>
    </div>
  </q-page>
</template>

<script>
import { defineComponent, ref } from 'vue'
import AppInput from '@/components/AppInput.vue'
import { storage } from '@/modules/utils'
import { useAuthStore } from '@/stores/auth-store'

export default defineComponent({
  name: 'LoginUser',
  components: {
    AppInput
  },
  data: () => {
    return {
      title: import.meta.env.APP_TITLE,
      disable: false,
      form: {
        usuario: '',
        senha: ''
      },
      formDialog: false,
      isPassword: true,
    }
  },
  methods: {
    loginUser() {
      this.disable = true;
      let usuario = this.form.usuario;
      let credential = {
        usuario: usuario,
        tipo: import.meta.env.APP_TIPO_LOGIN
      };
      this.$apiLogin.post(`/auth/login_user`, credential)
        .then(({ data }) => {
          this.disable = false;
          if (data.success) {
            storage.set('pretoken', data.user.pretoken);
            storage.set('login', data.user.login);
            storage.set('emailCad', data.user.emailCad);
            storage.set('telegramCad', data.user.telegramCad);
            let location = '/auth/login';
            if (this.$route.fullPath !== location) this.$router.push(location);
          } else {
            this.$q.notify({ type: 'negative', message: data.msg });
          }
        })
        .catch((error) => {
          this.disable = false;
          const msg = error.response && error.response.data && error.response.data.msg;
          this.$q.notify({ type: 'negative', message: msg || 'Ocorreu um erro ao tentar logar. Tente novamente mais tarde.' });
        })
    }
  },
  mounted() {
    if (useAuthStore().isAuth) this.$router.replace('/dashboard/index');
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
