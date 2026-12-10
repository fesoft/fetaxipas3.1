<template>
  <q-page padding class="docs-input row items-center justify-center">
    <div style="width: 300px; max-width: 90vw;">
      <q-form
      ref="myForm"
      autocorrect="off"
      autocapitalize="off"
      autocomplete="off"
      spellcheck="false"
      @submit="save"
      >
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
          <app-input autofocus v-model="form.usuario" label="Usuário" readonly></app-input>
          <app-select v-model="form.recVia" label="Recuperar via" required :options="optionsRecVia" @update:model-value="onSelectVia"></app-select>
          <app-input v-if="form.recVia == 'E-mail'" type="email" v-model="form.email" label="Email" required></app-input>
          <app-input-number v-if="form.recVia == 'SMS' || form.recVia == 'Telegram @fetaxiBot'" v-model="form.telegram" :label="form.recVia" required></app-input-number>
          <p v-show="form.recVia == 'SMS' || form.recVia == 'Telegram @fetaxiBot' " class="text-caption">{{ telegramCad }}</p>
          <p v-show="form.recVia == 'E-mail'" class="text-caption">{{ emailCad }}</p>
          <p v-show="form.telegram || form.email" class="text-caption">Você receberá um código de recuperação no {{ form.recVia  }} {{ form.telegram || form.email }}.</p>
        </q-card-section>
        <q-card-actions class="justify-center">
        <q-btn rounded label="Continuar" type="submit" color="positive" size="sm" :disable="disable"></q-btn>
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
import AppInputNumber from '@/components/AppInputNumber.vue'
import AppSelect from '@/components/AppSelect.vue'

export default defineComponent({
  name: 'RecoverStep1',
  components: {
    AppInput,
    AppInputNumber,
    AppSelect
  },
  data: () => {
    return {
      disable: false,
      title: 'Recuperar Senha',
      optionsRecVia:  ['E-mail', 'SMS', 'Telegram @fetaxiBot'],
      form: {
        usuario: '',
        recVia: 'E-mail',
        email: '',
        telegram: ''
      },
      formDialog: false,
      isPassword: true,
      emailCad: '',
      telegramCad: '',
    }
  },
  methods:{
    voltarLogin() {
      this.$router.push('/auth/login');
    },
    onSelectVia() {
      this.form.email = '';
      this.form.telegram = '';
    },
    save() {
      const usuario = (this.form.usuario || '').trim();
      if (!usuario) {
        this.disable = false;
        this.$q.notify({ type: 'warning', message: 'Usuário não identificado. Faça o login novamente.' });
        this.$router.push('/auth/loginUser');
        return;
      }
      this.disable = true
      let credential = {
        usuario: usuario,
        recVia: this.form.recVia,
        email: this.form.email,
        telegram: this.form.telegram,
        tipo: import.meta.env.APP_TIPO_LOGIN
      };
      this.$apiLogin.post(`/auth/recover_step1`, credential)
      .then(({data}) => {
          storage.set('pretoken', data.user.pretoken);
          storage.set('login', data.user.login);
          this.$router.push('/auth/recoverStep2');
      })
       .catch((error) => {
          this.disable = false;
          const msg = error.response && error.response.data && error.response.data.msg;
          this.$q.notify({ type: 'negative', message: msg || 'Ocorreu um erro ao tentar recuperar a senha. Tente novamente mais tarde.' });
        })
    },

  },
  mounted () {
    this.form.pretoken = storage.getItem('pretoken') || '';
    this.form.usuario = storage.getItem('login') || '';
    this.emailCad = storage.getItem('emailCad') || '';
    this.telegramCad = storage.getItem('telegramCad') || '';
    if (!this.form.usuario) {
      this.$q.notify({ type: 'warning', message: 'Usuário não identificado. Faça o login novamente.' });
      this.$router.replace('/auth/loginUser');
    }
  }
}
)
</script>
