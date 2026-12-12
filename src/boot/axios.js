import { defineBoot } from '#q-app'
import axios from 'axios'
import { useAuthStore } from '@/stores/auth-store'
import { useDashboardStore } from '@/stores/dashboard-store'
import { createAuthRefresh, isSessionInvalid, REFRESH_TIMEOUT_MS } from '@/modules/auth-refresh'
import { getApiErrorMessage } from '@/modules/api-error'


// Configuração base da API
const api = axios.create({
  baseURL: `${import.meta.env.BASE_URL}/${import.meta.env.API_VERSION}`,
  withCredentials: false,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-App-Tipo': import.meta.env.APP_TIPO_LOGIN
  },
});

const apiLogin = axios.create({
  baseURL:  `${import.meta.env.BASE_URL}`,
  withCredentials: false,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-App-Tipo': import.meta.env.APP_TIPO_LOGIN
  },
});

// A api3 não emite cookies para o tipo 'cooperado': o access token é enviado
// no header Authorization: Bearer em todas as requisições autenticadas.
// O Xcoop identifica a cooperativa do passageiro nos endpoints que leem a
// base da cooperativa (validado no backend por CoopAccessService).
api.interceptors.request.use((config) => {
  const auth = useAuthStore();
  config.headers = config.headers || {};
  if (auth.accessToken) {
    config.headers.Authorization = `Bearer ${auth.accessToken}`;
  }

  const coop = useDashboardStore().cooperativa || (auth.xCooperativas && auth.xCooperativas[0] && auth.xCooperativas[0].value);
  if (coop) {
    config.headers.Xcoop = coop;
  }
  return config;
});

// Instância do roteador, injetada pelo boot do Quasar.
// (Importar @/router não funciona: o default export é a factory do router,
// não a instância. A instância real só chega pelos parâmetros do boot.)
let routerInstance = null;

// Renovação de tokens: single-flight, timeout e cooldown vivem no módulo.
// O transporte usa apiLogin (a api3 não emite cookies para estes apps).
const authRefresh = createAuthRefresh({
  tipo: import.meta.env.APP_TIPO_LOGIN,
  post: (body) => apiLogin.post('/auth/refresh_token', body, { timeout: REFRESH_TIMEOUT_MS }),
  getRefreshToken: () => useAuthStore().refreshToken,
  setTokens: ({ accessToken, refreshToken }) => {
    const authStore = useAuthStore()
    authStore.accessToken = accessToken
    authStore.refreshToken = refreshToken
  }
})

// Encerra a sessão e abre o loginUser imediatamente.
// Chamado apenas quando o servidor rejeitou a renovação (401/403/419) ou
// quando não há mais refresh token local — nunca por falha de rede.
const forceLogout = () => {
  const authStore = useAuthStore();
  // Já deslogado: evita repetir a navegação quando várias requisições
  // falham ao mesmo tempo.
  if (!authStore.isAuth && !authStore.refreshToken) return;

  authStore.logout();

  if (routerInstance && typeof routerInstance.replace === 'function') {
    routerInstance.replace({ name: 'loginUser' }).catch(() => {});
  } else if (typeof window !== 'undefined') {
    // Fallback (modo hash): navega direto para o login
    window.location.hash = '#/auth/loginUser';
  }
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Mensagem amigável padronizada (a API responde { success, msg }).
    error.apiMessage = getApiErrorMessage(error);

    const originalRequest = error.config;
    if (error.response?.status !== 401 || !originalRequest || originalRequest._retry) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      // Chamadas concorrentes compartilham a mesma renovação (single-flight).
      await authRefresh.refreshTokens();
      return api(originalRequest);
    } catch (refreshError) {
      // Só desloga quando a sessão não pode mais ser renovada. Falha de
      // rede/timeout/5xx mantém o usuário logado: a próxima requisição tenta
      // de novo (respeitando o cooldown do módulo).
      if (isSessionInvalid(refreshError)) forceLogout();
      // Propaga o erro original da requisição (o refresh é detalhe interno).
      return Promise.reject(error);
    }
  }
);

export default defineBoot(({ app, router }) => {
  routerInstance = router;
  app.config.globalProperties.$axios = axios;
  app.config.globalProperties.$api = api;
  app.config.globalProperties.$apiLogin = apiLogin;
});

// Erros de login/cadastro seguem o mesmo formato, mas não passam pela
// renovação de sessão do `api`.
apiLogin.interceptors.response.use(
  (response) => response,
  (error) => {
    error.apiMessage = getApiErrorMessage(error);
    return Promise.reject(error);
  }
);

export { api, apiLogin };
