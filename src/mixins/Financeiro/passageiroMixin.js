import { clone } from '@/modules/utils'
import { notifyApiError } from '@/modules/api-error'

export const  passageiroMixin = {
  data: () => {
    return {
      options: {
        AREA_ID: [],
        CENTRO_CUSTO_ID: []
      }
    }
  },
  methods: {
    getPassageiro() {
      this.$api.get('/passageiro')
      .then(({data}) => {
        this.form = data.resultado[0] || [];
        this.formOld = clone(this.form);
      })
      .catch((error) => notifyApiError(this, error))
    },
  },
  mounted () {
    this.formTitle = `Meus dados`
    this.getPassageiro()
    this.getCentroCusto().then(({data}) => {
      this.options['CENTRO_CUSTO_ID'] = data.resultado || [];
    }).catch((error) => notifyApiError(this, error))
    this.getArea().then(({data}) => {
      this.options['AREA_ID'] = data.resultado || [];
    }).catch((error) => notifyApiError(this, error))
  }
}
