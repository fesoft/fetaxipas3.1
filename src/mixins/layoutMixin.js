import { notifyApiError } from '@/modules/api-error'

export const layoutMixin = {
  methods: {
    saveLayout (table, importColums) {
      let params = {
        TABLE_NAME: table,
        IMPORT_COLUMNS: importColums
      };
      this.$api.post('/layout', params)
      .then(({data}) => {
        if(data.success) {
        } else {
          this.$q.notify({type: 'negative', message: data.msg})
        }
      })
      .catch((error) => notifyApiError(this, error))
    },
    getLayout (table) {
      return this.$api.get(`/options/layout/${table}`)
    },
  }
}
