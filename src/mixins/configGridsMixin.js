import { notifyApiError } from '@/modules/api-error'

export const configGridsMixin = {
  methods: {
    saveConfigGrids () {
      let params = {
        TABLE_NAME: this.grid.table,
        VISIBLE_COLUMNS: this.visibleColumns,
      };
      this.$api.post('/config_grids', params)
      .then(({data}) => {
        if(data.success) {
        } else {
          this.$q.notify({type: 'negative', message: data.msg})
        }
      })
      .catch((error) => notifyApiError(this, error))
    },
    getConfigGrids () {
      return this.$api.get(`/options/config_grids/${this.grid.table}`)
    },
  }
}
