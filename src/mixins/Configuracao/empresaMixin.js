import { clone } from '@/modules/utils'

export const  empresaMixin = {
  data: () => {
    return {
      options: {      
      }
    }
  },
  methods: {
    getParametros() {
      this.$api.get('/options/empresa_config')
      .then(({data}) => {
        this.form = data.resultado || {};
        this.formOld = clone(this.form);
      })
    },
  },
  computed: {
    fieldsList(){
      var list = []
      this.fields.map((item) => item.fields)
        .forEach((value, index, array) => {
          list = Array.prototype.concat(list,value)
        })
      return list
    }
  },
  mounted () {
    this.getParametros();
  }
};
