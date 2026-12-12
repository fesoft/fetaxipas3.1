<template>
  <q-page padding class="docs-input row items-center justify-center">
    <div style="width: 300px; max-width: 90vw;" @keydown.enter="login">
      <q-form ref="myForm" autocorrect="off" autocapitalize="off" autocomplete="off" spellcheck="false" @submit="login">
        <q-card>
          <q-bar class="bg-primary text-white rounded-top-bar">
            <q-btn flat dense icon="arrow_back" @click="voltarLogin" />
            <q-space />
            <div class="text-weight-bold">
              {{ title}}
            </div>
            <q-space />
          </q-bar>

          <q-card-section class="q-col-gutter-xs">
            <app-input v-model="form.login" disable label="Usuário">
            </app-input>
            <q-input autofocus rounded standout
               v-model="form.senha" label="Senha"
              :type="isPassword ? 'password' : 'text'" required>
              <template v-slot:append>
                <q-icon :name="isPassword ? 'visibility_off' : 'visibility'" class="cursor-pointer"
                  @click="isPassword = !isPassword" />
              </template>
            </q-input>
          </q-card-section>
          <q-card-actions class="justify-center row">
            <q-btn rounded label="Login" type="submit" color="positive" size="sm" class="col-12" :disable="disable"></q-btn>
            <q-btn label="Recuperar Senha" color="blue" flat no-caps size="sm" @click="recover" class="col-12"></q-btn>
          </q-card-actions>
        </q-card>
      </q-form>
    </div>
  </q-page>
</template>

<script>
import { defineComponent, ref } from 'vue'
import AppInput from '@/components/AppInput.vue'
import { storage, verificarForcaSenha } from '@/modules/utils'
import { extrairTokens } from '@/modules/auth-tokens'
import { mapActions } from 'pinia'
import { useAuthStore } from '@/stores/auth-store'

export default defineComponent({
  name: 'Login',
  components: {
    AppInput
  },
  data: () => {
    return {
      title: import.meta.env.APP_TITLE,
      form: {
        login: '',
        senha: '',
        pretoken: ''
      },
      disable: false,
      formDialog: false,
      isPassword: true,
    }
  },
  methods: {
    voltarLogin() {
      this.$router.push('/auth/loginUser');
    },
    ...mapActions(useAuthStore, ['setAuth', 'setUser', 'setPermitions', 'setMenus']),
    login() {
      this.disable = true;
      let force = verificarForcaSenha(this.form.senha);
      let credential = {
        pretoken: this.form.pretoken,
        senha: this.form.senha,
        tipo: import.meta.env.APP_TIPO_LOGIN
      };
      this.$apiLogin.post(`/auth/login_duplo`, credential)
        .then(({ data }) => {
          this.disable = false;

          if (data.success) {
            // Verificar se precisa de TOTP
            if (data.requires_totp) {
              // Salvar dados temporariamente
              storage.set('temp_user_data', data.resultado.user);
              storage.set('temp_user_permitions', data.resultado.permitions);
              storage.set('temp_user_menus', data.resultado.menus);
              storage.set('temp_user_config', data.resultado.config);
              storage.set('temp_user_cooperativas', data.resultado.cooperativas);
              storage.set('temp_force', force);

              // Salvar novo pretoken para verificação TOTP
              storage.set('pretoken', data.pretoken);

              // Redirecionar para verificação TOTP
              this.$router.push('/auth/verificar-totp');
              return;
            }

            const { accessToken, refreshToken } = extrairTokens(data);
            if (!accessToken || !refreshToken) {
              this.$q.notify({ type: 'negative', message: 'Resposta de login sem tokens de acesso' });
              return;
            }

            const store = useAuthStore();
            store.isAuth = true;
            store.user = data.resultado.user;
            store.permitions = data.resultado.permitions;
            store.menus = data.resultado.menus;
            store.config = data.resultado.config;
            store.accessToken = accessToken;
            store.refreshToken = refreshToken;
            store.xCooperativas = data.resultado.cooperativas || [];
            storage.set('Xcooperativas', store.xCooperativas);

            storage.set('pretoken', '');
            storage.set('login', '');
            let location = force == 'FORTE' ? `/dashboard/index` : '/auth/alterasenha';
            if (this.$route.fullPath !== location) this.$router.push(location);
          }
          else {
            this.$q.notify({ type: 'negative', message: (data && data.msg) || 'Erro ao fazer o login' })
          }
        })
        .catch((error) => {
          const response = error.response;
          if (response && response.data && response.data.msg == "Expired token") {
              if (this.$route.fullPath !== '/auth/loginUser')
                this.$router.push({ name: 'loginUser' });
            } else {
              this.$q.notify({ type: 'negative', message: (response && response.data && response.data.msg) || 'Erro ao fazer o login'})
            }
          this.disable = false;
        })
    },
    recover() {
      this.$router.push('/auth/recoverStep1')
    },
  },
  mounted() {
    this.form.pretoken = storage.getItem('pretoken');
    this.form.login = storage.getItem('login');
    if (!this.form.login) this.$router.push({ name: 'loginUser' });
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
  -webkit-box-shadow: 0 0 0 30px #1d1d1d inset !important;
  -webkit-text-fill-color: white !important;
}

/* Modo claro */
.body--light input:-webkit-autofill,
.body--light input:-webkit-autofill:hover,
.body--light input:-webkit-autofill:focus,
.body--light input:-webkit-autofill:active {
  -webkit-box-shadow: 0 0 0 30px #ffffff inset !important;
  -webkit-text-fill-color: #000000 !important;
}
</style>
