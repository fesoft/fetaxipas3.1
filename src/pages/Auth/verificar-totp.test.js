// @vitest-environment jsdom
// Testes de src/pages/Auth/verificar-totp.vue
//
// Regressão: a apiCli3 devolve os tokens do verify_totp em snake_case
// (token/refresh_token). Se a tela não os gravar no auth-store, o app abre
// autenticado sem enviar Authorization — a primeira requisição cai em 401 e o
// usuário volta ao login.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import VerificarTOTP from '@/pages/Auth/verificar-totp.vue'

const { storeMock, storageMock } = vi.hoisted(() => ({
  storeMock: {
    isAuth: false,
    user: null,
    permitions: null,
    menus: null,
    accessToken: null,
    refreshToken: null
  },
  storageMock: {
    getItem: vi.fn(),
    set: vi.fn(),
    remove: vi.fn()
  }
}))

vi.mock('@/stores/auth-store', () => ({
  useAuthStore: () => storeMock
}))

vi.mock('@/modules/utils', () => ({
  storage: storageMock
}))

const tempData = {
  temp_user_data: { id: 42, login: 'passageiro' },
  temp_user_permitions: ['visualizar'],
  temp_user_menus: ['dashboard'],
  temp_force: 'FORTE',
  login: 'passageiro',
  pretoken: 'pretoken-teste'
}

function mountPage () {
  const notify = vi.fn()
  const push = vi.fn()

  const wrapper = mount(VerificarTOTP, {
    global: {
      mocks: {
        $q: { notify, platform: { is: { mobile: false } } },
        $router: { push }
      }
    }
  })

  return { wrapper, notify, push }
}

beforeEach(() => {
  storeMock.isAuth = false
  storeMock.user = null
  storeMock.permitions = null
  storeMock.menus = null
  storeMock.accessToken = null
  storeMock.refreshToken = null

  storageMock.getItem.mockImplementation((key) => tempData[key] ?? null)
  storageMock.set.mockReset()
  storageMock.remove.mockReset()
})

describe('verificar-totp', () => {
  it('grava os tokens devolvidos pela apiCli3 e entra no dashboard', async () => {
    const { wrapper, push } = mountPage()

    await wrapper.vm.completarLogin({
      success: true,
      token: 'acesso-1',
      refresh_token: 'refresh-1'
    })

    expect(storeMock.isAuth).toBe(true)
    expect(storeMock.accessToken).toBe('acesso-1')
    expect(storeMock.refreshToken).toBe('refresh-1')
    expect(push).toHaveBeenCalledWith('/dashboard/index')

    wrapper.unmount()
  })

  it('não abre a sessão quando a resposta não traz os tokens', async () => {
    const { wrapper, push, notify } = mountPage()

    await wrapper.vm.completarLogin({ success: true })

    expect(storeMock.isAuth).toBe(false)
    expect(storeMock.accessToken).toBeNull()
    expect(storeMock.refreshToken).toBeNull()
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'negative' }))
    expect(push).toHaveBeenCalledWith('/auth/loginUser')

    wrapper.unmount()
  })
})
