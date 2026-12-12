// @/stores/auth-store.js
import { defineStore } from 'pinia'
import { api } from '@/boot/axios'
import { storage } from '@/modules/utils'

export const useAuthStore = defineStore('fp_auth', {
  state: () => ({
    isAuth: null,
    user: null,
    permitions: null,
    menus: null,
    config: null,
    isOnline: true,
    accessToken: null,
    refreshToken: null,
    xCooperativas: []
  }),

  actions: {
    setAuth(payload) {
      this.isAuth = payload
    },
    setUser(payload) {
      this.user = payload
    },
    setPermitions(payload) {
      this.permitions = payload
    },
    setMenus(payload) {
      this.menus = payload
    },
    setConfig(payload) {
      this.config = payload
    },
    setAccessToken(payload) {
      this.accessToken = payload
    },
    setRefreshToken(payload) {
      this.refreshToken = payload
    },

    // Mantém isOnline sincronizado com a conectividade real do dispositivo.
    // Antes ficava sempre true (mesmo offline), gravando CONECTADO:true
    // incorreto nas coordenadas de monitoramento.
    initNetworkListeners() {
      if (typeof window === 'undefined') return
      this.isOnline = navigator.onLine
      window.addEventListener('online', () => { this.isOnline = true })
      window.addEventListener('offline', () => { this.isOnline = false })
    },


    logout() {
      this.isAuth = false
      this.user = null
      this.permitions = null
      this.menus = null
      this.config = null
      this.accessToken = null,
      this.refreshToken = null
      this.xCooperativas = []
    },

    getAccessToken() {
      return this.accessToken
    },
    getRefreshToken() {
      return this.refreshToken
    },

    async updateSelfie(selfieData) {
      try {
        const response = await api.post('/user/selfie_upload', {
          selfie: selfieData
        })

        if (this.user) {
          this.user.selfie = selfieData
        }

        return response
      } catch (error) {
        console.error('Erro ao salvar selfie:', error)
        throw error
      }
    },

    async loadUserSelfie() {
      try {
        if (!this.user || !this.user.id) return undefined
        const response = await api.get(`/user/selfie/${this.user.id}`)
        if (this.user && response.data && response.data.resultado) {
          this.user.selfie = response.data.resultado
        }
        return response.data ? response.data.resultado : undefined
      } catch (error) {
        console.error('Erro ao carregar selfie:', error)
        throw error
      }
    },
  },
  persist: {
    storage: storage,
    omit: [
      'user.selfie'
    ]
  }
})
