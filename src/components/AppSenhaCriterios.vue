<template>
  <div class="app-senha-criterios q-mt-sm">
    <div
      v-for="criterio in criterios"
      :key="criterio.chave"
      class="row items-center no-wrap q-mb-xs"
    >
      <q-icon
        :name="criterio.atendido ? 'check_circle' : 'cancel'"
        :color="criterio.atendido ? 'positive' : 'negative'"
        :aria-label="criterio.atendido ? 'Atendido' : 'Não atendido'"
        size="xs"
        class="q-mr-xs"
      />
      <span class="text-body2">{{ criterio.texto }}</span>
    </div>
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import { avaliarCriteriosSenha } from '@/modules/utils'

export default defineComponent({
  name: 'AppSenhaCriterios',
  props: {
    senha: {
      type: String,
      default: '',
    },
    usuario: {
      type: String,
      default: '',
    },
  },
  computed: {
    criterios () {
      const status = avaliarCriteriosSenha(this.senha, this.usuario)

      return [
        {
          chave: 'maiusculasMinusculas',
          texto: '1 - A senha precisa conter letras maiúsculas e minúsculas',
          atendido: status.letrasMaiusculasMinusculas,
        },
        {
          chave: 'numeroEspecial',
          texto: '2 - Números e pelo menos um caractere especial "[@!#$%&*+=?|-]"',
          atendido: status.numerosCaractereEspecial,
        },
        {
          chave: 'semSequencia',
          texto: '3 - A senha não pode conter sequência numérica ou alfabética. Ex.: 123 ou aBC',
          atendido: status.semSequencia,
        },
        {
          chave: 'semTrechoUsuario',
          texto: '4 - A senha não pode conter sequência de 3 ou mais caracteres do nome do usuário',
          atendido: status.semTrechoUsuario,
        },
        {
          chave: 'semRepeticao',
          texto: '5 - A senha não pode conter números ou letras repetidas. Ex.: 111 ou aaa',
          atendido: status.semRepeticao,
        },
      ]
    },
  },
})
</script>
