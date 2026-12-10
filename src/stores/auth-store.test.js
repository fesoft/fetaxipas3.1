// Testes unitários de src/stores/auth-store.js
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useAuthStore } from '@/stores/auth-store'

// utils.js importa o Quasar no carregamento (storage depende de Platform).
vi.mock('quasar', () => ({
  Platform: { is: { mobile: false } },
  LocalStorage: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn(), has: vi.fn() },
  SessionStorage: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn(), has: vi.fn() },
}))

// Substitui @/boot/axios (que importa #q-app e import.meta.env) por mocks.
const { apiPost, apiGet } = vi.hoisted(() => ({
  apiPost: vi.fn(),
  apiGet: vi.fn()
}))

vi.mock('@/boot/axios', () => ({
  api: { post: apiPost, get: apiGet },
  apiLogin: { post: vi.fn() }
}))

const userMock = { id: 7, nome: 'João', email: 'joao@fetaxi.com.br' }

describe('auth-store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    apiPost.mockReset()
    apiGet.mockReset()
  })

  describe('setters', () => {
    it('define isAuth', () => {
      const store = useAuthStore()
      store.setAuth(true)
      expect(store.isAuth).toBe(true)
    })

    it('define user', () => {
      const store = useAuthStore()
      store.setUser(userMock)
      expect(store.user).toEqual(userMock)
    })

    it('define permitions, menus e config', () => {
      const store = useAuthStore()
      store.setPermitions(['P1'])
      store.setMenus([{ label: 'Home' }])
      store.setConfig({ key: 'value' })
      expect(store.permitions).toEqual(['P1'])
      expect(store.menus).toEqual([{ label: 'Home' }])
      expect(store.config).toEqual({ key: 'value' })
    })
  })

  describe('logout', () => {
    it('limpa todos os dados de autenticação', () => {
      const store = useAuthStore()
      store.setAuth(true)
      store.setUser(userMock)
      store.setPermitions(['P1'])
      store.setMenus([{ label: 'Home' }])
      store.setConfig({ key: 'value' })

      store.logout()

      expect(store.isAuth).toBe(false)
      expect(store.user).toBeNull()
      expect(store.permitions).toBeNull()
      expect(store.menus).toBeNull()
      expect(store.config).toBeNull()
    })
  })

  describe('initNetworkListeners', () => {
    it('sincroniza isOnline com navigator.onLine e eventos de conexão', () => {
      const store = useAuthStore()
      const listeners = {}
      const addEventListener = vi.fn((event, cb) => { listeners[event] = cb })

      Object.defineProperty(window, 'addEventListener', { value: addEventListener, writable: true })
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })

      store.initNetworkListeners()
      expect(store.isOnline).toBe(true)
      expect(addEventListener).toHaveBeenCalledWith('online', expect.any(Function))
      expect(addEventListener).toHaveBeenCalledWith('offline', expect.any(Function))

      listeners.offline()
      expect(store.isOnline).toBe(false)

      listeners.online()
      expect(store.isOnline).toBe(true)
    })

    it('não faz nada quando window não existe', () => {
      const store = useAuthStore()
      const originalWindow = global.window
      // @ts-expect-error simula ambiente sem window (SSR)
      global.window = undefined

      expect(() => store.initNetworkListeners()).not.toThrow()
      expect(store.isOnline).toBe(true) // estado inicial

      global.window = originalWindow
    })
  })

  describe('updateSelfie', () => {
    it('envia a selfie e atualiza o user local', async () => {
      const store = useAuthStore()
      store.setUser(userMock)
      apiPost.mockResolvedValue({ data: { success: true } })

      const response = await store.updateSelfie('data:image/png;base64,abc')

      expect(apiPost).toHaveBeenCalledWith('/user/selfie_upload', { selfie: 'data:image/png;base64,abc' })
      expect(store.user.selfie).toBe('data:image/png;base64,abc')
      expect(response.data.success).toBe(true)
    })

    it('não quebra quando não há user', async () => {
      const store = useAuthStore()
      apiPost.mockResolvedValue({ data: { success: true } })

      await store.updateSelfie('data:image/png;base64,abc')

      expect(apiPost).toHaveBeenCalled()
    })

    it('propaga erro em falha da API', async () => {
      const store = useAuthStore()
      const error = new Error('network')
      apiPost.mockRejectedValue(error)
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      await expect(store.updateSelfie('x')).rejects.toThrow('network')
      expect(consoleSpy).toHaveBeenCalled()

      consoleSpy.mockRestore()
    })
  })

  describe('loadUserSelfie', () => {
    it('carrega a selfie do usuário autenticado', async () => {
      const store = useAuthStore()
      store.setUser(userMock)
      apiGet.mockResolvedValue({ data: { resultado: 'data:image/png;base64,abc' } })

      const resultado = await store.loadUserSelfie()

      expect(apiGet).toHaveBeenCalledWith('/user/selfie/7')
      expect(resultado).toBe('data:image/png;base64,abc')
      expect(store.user.selfie).toBe('data:image/png;base64,abc')
    })

    it('retorna undefined sem chamar a API quando não há user', async () => {
      const store = useAuthStore()

      const resultado = await store.loadUserSelfie()

      expect(apiGet).not.toHaveBeenCalled()
      expect(resultado).toBeUndefined()
    })

    it('propaga erro em falha da API', async () => {
      const store = useAuthStore()
      store.setUser(userMock)
      const error = new Error('network')
      apiGet.mockRejectedValue(error)
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      await expect(store.loadUserSelfie()).rejects.toThrow('network')

      consoleSpy.mockRestore()
    })
  })
})