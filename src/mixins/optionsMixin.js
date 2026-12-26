export const optionsMixin = {
  data: () => {
    return {
      optionsSimNao: [{value:'S', label:'Sim'},{value:'N', label:'Não'}],
    }
  },
  methods: {
    // -----------------------------------------------------------------------
    // Opções consultadas via OptionsController (sem _select/_criterio no front)
    // -----------------------------------------------------------------------
    getEmpresa () {
      return this.$api.get('/options/empresa')
    },
    getParametros () {
      return this.$api.get('/empresa')
    },
    getClienteVoucher () {
      return this.$api.get('/cliente_options_voucher')
    },
    getTabelaPreco () {
      return this.$api.get('/options/tabela_preco')
    },
    getTabPreco () {
      return this.getTabelaPreco()
    },
    getCooperado () {
      return this.$api.get('/options/cooperado')
    },
    getCooperadoRel () {
      return this.$api.get('/options/cooperado_rel')
    },
    getVwRoteiro (clienteId) {
      return this.$api.get('/options/vw_roteiro', {
        params: clienteId ? { cliente_id: clienteId } : {},
      })
    },
    getRoteiro () {
      return this.$api.get('/options/roteiro')
    },
    getArea () {
      return this.$api.get('/options/area')
    },
    getMotivo () {
      return this.$api.get('/options/motivo')
    },
    getCentroCusto (areaId) {
      return this.$api.get('/options/centro_custo', {
        params: areaId ? { area_id: areaId } : {},
      })
    },
    getCentroCustoRel (params) {
      return this.$api.get('/cliente_options_centrocusto', { params })
    },
    getCrCliente () {
      return this.$api.get('/options/cr_cliente')
    },
    getPassageiro (origem) {
      return this.$api.get('/options/passageiro', {
        params: origem ? { origem } : {},
      })
    },
    getMunicipio () {
      return this.$api.get('/options/municipio')
    },
    getSegGrupo (tipo) {
      return this.$api.get(`/options/seg_grupo/${tipo}`)
    },
    getRelatorio (grupo) {
      return this.$api.get(`/options/relatorio/${grupo}`)
    },
    getCreatedBy () {
      return this.$api.get('/options/created_by')
    },
  }
}
