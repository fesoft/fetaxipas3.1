// @vitest-environment jsdom
// Testes de src/pages/Auth/verificar-totp.vue
//
// Regressão: a api3 devolve os tokens do verify_totp em camelCase
// (accessToken/refreshToken). A tela lia data.token/data.refresh_token e
// abria o app autenticado sem tokens — a primeira requisição caía em 401 e o
// usuário voltava ao login.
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
  it('grava accessToken/refreshToken devolvidos pela api3 e entra no dashboard', async () => {
    const { wrapper, push } = mountPage()

    await wrapper.vm.completarLogin({
      success: true,
      accessToken: 'acesso-1',
      refreshToken: 'refresh-1'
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
