<script>
import { defineComponent } from 'vue'
import AppFormDialog from '@/components/AppFormDialog.vue'
import { passageiroMixin } from '@/mixins/Financeiro/passageiroMixin'

export default defineComponent({
  name: 'passageiro-form-dialog',
  extends: AppFormDialog,
  mixins: [ passageiroMixin ]
})
</script>
