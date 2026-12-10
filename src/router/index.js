import { route } from 'quasar/wrappers'
import { createRouter, createMemoryHistory, createWebHistory, createWebHashHistory } from 'vue-router'
import routes from './routes'
import { storage, token } from '@/modules/utils'

/*
* If not building with SSR mode, you can
* directly export the Router instantiation;
*
* The function below can be async too; either use
* async/await or return a Promise which resolves
* with the Router instance.
*/

export default route(function (/* { store, ssrContext } */) {
  const createHistory = import.meta.env.QUASAR_SERVER
  ? createMemoryHistory
  : (import.meta.env.QUASAR_VUE_ROUTER_MODE === 'history' ? createWebHistory : createWebHashHistory)

  const guardRoute = (to, from, next) => {
    let expire = storage.getItem('fp_token_expire');
    let d = new Date();
    let now = d.getTime() / 1000;
    if (token() &&  now < expire) {
      next()
    } else {
      next('/auth/loginUser')
    }
  };

  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,

    // Leave this as is and make changes in quasar.conf.js instead!
    // quasar.conf.js -> build -> vueRouterMode
    // quasar.conf.js -> build -> publicPath
    history: createHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE)
  })

  Router.beforeEach((to, from, next) => {
    if(to.meta.auth) {
      guardRoute(to, from, next)
    } else {
      next()
    }
  });

  return Router
})
