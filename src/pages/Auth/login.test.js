// @vitest-environment jsdom
// Testes de src/pages/Auth/login.vue
//
// Regressão: a apiCli3 devolve os tokens em snake_case (token/refresh_token).
// Se a tela não os gravar no auth-store, o axios não monta o header
// Authorization e a primeira requisição autenticada cai em 401.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { shallowMount, flushPromises } from '@vue/test-utils'
import Login from '@/pages/Auth/login.vue'

const { storeMock, storageMock, verificarForcaSenhaMock } = vi.hoisted(() => ({
  storeMock: {
    isAuth: null,
    user: null,
    permitions: null,
    menus: null,
    config: null,
    accessToken: null,
    refreshToken: null
  },
  storageMock: {
    getItem: vi.fn(),
    set: vi.fn(),
    remove: vi.fn()
  },
  verificarForcaSenhaMock: vi.fn(() => 'FORTE')
}))

vi.mock('@/stores/auth-store', () => ({
  useAuthStore: () => storeMock
}))

vi.mock('@/modules/utils', () => ({
  storage: storageMock,
  verificarForcaSenha: verificarForcaSenhaMock
}))

const mountPage = () => {
  const notify = vi.fn()
  const push = vi.fn()
  const post = vi.fn()

  const wrapper = shallowMount(Login, {
    global: {
      stubs: {
        QPage: true,
        QForm: true,
        QCard: true,
        QBar: true,
        QSpace: true,
        QCardSection: true,
        QInput: true,
        QIcon: true,
        QCardActions: true,
        QBtn: true
      },
      mocks: {
        $q: { notify },
        $router: { push },
        $route: { fullPath: '/auth/login' },
        $apiLogin: { post }
      }
    }
  })

  return { wrapper, notify, push, post }
}

beforeEach(() => {
  storeMock.isAuth = null
  storeMock.user = null
  storeMock.permitions = null
  storeMock.menus = null
  storeMock.config = null
  storeMock.accessToken = null
  storeMock.refreshToken = null

  storageMock.getItem.mockImplementation((key) => (key === 'login' ? 'usuario.teste' : null))
  storageMock.set.mockReset()
  storageMock.remove.mockReset()
  verificarForcaSenhaMock.mockReset().mockReturnValue('FORTE')
})

describe('login', () => {
  it('envia a senha sem hash e grava os tokens da apiCli3 no auth-store', async () => {
    const { wrapper, push, post } = mountPage()

    post.mockResolvedValueOnce({
      data: {
        success: true,
        resultado: {
          user: { id: 1, login: 'usuario.teste' },
          permitions: ['visualizar'],
          menus: ['dashboard']
        },
        token: 'acesso-1',
        refresh_token: 'refresh-1'
      }
    })

    wrapper.vm.form.senha = 'Senha@123'
    await wrapper.vm.login()
    await flushPromises()

    expect(post).toHaveBeenCalledWith(
      '/auth/login_duplo',
      expect.objectContaining({ senha: 'Senha@123', tipo: 'passageiro' })
    )
    expect(storeMock.isAuth).toBe(true)
    expect(storeMock.accessToken).toBe('acesso-1')
    expect(storeMock.refreshToken).toBe('refresh-1')
    expect(push).toHaveBeenCalledWith('/dashboard/index')

    wrapper.unmount()
  })

  it('não abre a sessão quando a resposta não traz tokens', async () => {
    const { wrapper, notify, push, post } = mountPage()

    post.mockResolvedValueOnce({
      data: {
        success: true,
        resultado: {
          user: { id: 1, login: 'usuario.teste' },
          permitions: [],
          menus: []
        }
      }
    })

    await wrapper.vm.login()
    await flushPromises()

    expect(storeMock.isAuth).toBeNull()
    expect(storeMock.accessToken).toBeNull()
    expect(storeMock.refreshToken).toBeNull()
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'negative' }))
    expect(push).not.toHaveBeenCalled()

    wrapper.unmount()
  })

  it('guarda os dados temporários e segue para o TOTP quando exigido', async () => {
    const { wrapper, push, post } = mountPage()

    post.mockResolvedValueOnce({
      data: {
        success: true,
        requires_totp: true,
        resultado: {
          user: { id: 1, login: 'usuario.teste' },
          permitions: [],
          menus: [],
          empresas: []
        },
        pretoken: 'pretoken-totp'
      }
    })

    await wrapper.vm.login()
    await flushPromises()

    expect(storeMock.isAuth).toBeNull()
    expect(storageMock.set).toHaveBeenCalledWith('temp_user_data', expect.any(Object))
    expect(storageMock.set).toHaveBeenCalledWith('pretoken', 'pretoken-totp')
    expect(push).toHaveBeenCalledWith('/auth/verificar-totp')

    wrapper.unmount()
  })
})
