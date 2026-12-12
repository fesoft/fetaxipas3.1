import { notifyApiError } from '@/modules/api-error'
import { useAuthStore } from '@/stores/auth-store'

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
      const id = useAuthStore().user?.id
      let params ={
        _select: 'VISIBLE_COLUMNS',
        TABLE_NAME: this.grid.table,
      };
      if (id)
      return this.$api.get(`/config_grids`, {params})
    },
  }
}
