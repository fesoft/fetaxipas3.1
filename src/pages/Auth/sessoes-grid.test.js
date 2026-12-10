// Testes unitários de src/pages/Auth/sessoes-grid.vue
//
// A página lista as sessões ativas do usuário e permite encerrar uma sessão
// (DELETE /auth_sessions/{id}). Quando a sessão encerrada é a atual, o backend
// limpa os cookies — a página deve deslogar e redirecionar para o login.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import SessoesGrid from '@/pages/Auth/sessoes-grid.vue'

// Substitui o módulo do auth-store para evitar a cadeia de importação
// (boot/axios, quasar etc.) e permitir espiar o logout.
const { logoutMock } = vi.hoisted(() => ({ logoutMock: vi.fn() }))

vi.mock('@/stores/auth-store', () => ({
  useAuthStore: () => ({ logout: logoutMock })
}))

const sessoesMock = [
  {
    id: 1,
    ip: '192.168.0.10',
    user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
    created_at: '2026-08-10 08:00:00',
    last_used_at: '2026-08-11 09:30:00',
    atual: true
  },
  {
    id: 2,
    ip: '10.0.0.5',
    user_agent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    created_at: '2026-08-09 14:00:00',
    last_used_at: null,
    atual: false
  }
]

// Monta a página com mocks de $api, $q e $router. As implementações de
// get/delete são passadas ANTES do mount (o mounted() já dispara a carga).
// O $q.dialog confirma automaticamente (onOk é invocado na hora), simulando
// o usuário aceitando a confirmação de encerramento.
function mountPage ({ apiGetImpl, apiDeleteImpl } = {}) {
  const apiGet = vi.fn(apiGetImpl || (() => Promise.resolve({ data: { success: true, sessions: [] } })))
  const apiDelete = vi.fn(apiDeleteImpl || (() => Promise.resolve({ data: { success: true } })))
  const notify = vi.fn()
  const dialog = vi.fn(() => ({ onOk: (cb) => cb() }))
  const routerReplace = vi.fn()

  const wrapper = mount(SessoesGrid, {
    global: {
      mocks: {
        $api: { get: apiGet, delete: apiDelete },
        $q: { notify, dialog },
        $router: { replace: routerReplace }
      }
    }
  })

  return { wrapper, apiGet, apiDelete, notify, dialog, routerReplace }
}

describe('sessoes-grid', () => {
  beforeEach(() => {
    logoutMock.mockClear()
  })

  it('carrega as sessões no mounted e renderiza os dados', async () => {
    const { wrapper, apiGet } = mountPage({
      apiGetImpl: () => Promise.resolve({ data: { success: true, sessions: sessoesMock } })
    })

    await flushPromises()

    expect(apiGet).toHaveBeenCalledWith('/auth_sessions')
    expect(wrapper.vm.sessoes).toHaveLength(2)
    expect(wrapper.vm.loading).toBe(false)
  })

  it('mantém a lista vazia e não quebra quando a resposta não tem success', async () => {
    const { wrapper, apiGet } = mountPage({
      apiGetImpl: () => Promise.resolve({ data: { success: false, msg: 'Erro ao carregar' } })
    })

    await flushPromises()

    expect(wrapper.vm.sessoes).toHaveLength(0)
    expect(wrapper.vm.erro).toBe('Erro ao carregar')
  })

  it('exibe notificação negativa em erro de rede no carregamento', async () => {
    const { wrapper, notify } = mountPage({
      apiGetImpl: () => Promise.reject({ response: { data: { msg: 'Falha de conexão' } } })
    })

    await flushPromises()

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'negative' }))
    expect(wrapper.vm.erro).toBe('Falha de conexão')
  })

  it('descreve o dispositivo a partir do user_agent', async () => {
    const { wrapper } = mountPage()

    const desktop = wrapper.vm.descricaoDispositivo(sessoesMock[0])
    expect(desktop).toContain('Chrome')
    expect(desktop).toContain('Windows')

    const mobile = wrapper.vm.descricaoDispositivo(sessoesMock[1])
    expect(mobile).toContain('Safari')
    expect(mobile).toContain('iOS')
  })

  it('usa ícone de smartphone para dispositivos móveis', async () => {
    const { wrapper } = mountPage()

    expect(wrapper.vm.iconeDispositivo(sessoesMock[1])).toBe('smartphone')
    expect(wrapper.vm.iconeDispositivo(sessoesMock[0])).toBe('laptop')
    expect(wrapper.vm.iconeDispositivo({ user_agent: null })).toBe('devices')
  })

  it('exclui uma sessão não atual chamando DELETE e recarrega a lista', async () => {
    const { wrapper, apiGet, apiDelete, notify } = mountPage({
      apiGetImpl: () => Promise.resolve({ data: { success: true, sessions: sessoesMock } }),
      apiDeleteImpl: () => Promise.resolve({ data: { success: true, msg: 'Sessão encerrada com sucesso' } })
    })

    await flushPromises()
    await wrapper.vm.excluirSessao(sessoesMock[1])
    await flushPromises()

    expect(apiDelete).toHaveBeenCalledWith('/auth_sessions/2')
    expect(apiGet).toHaveBeenCalledTimes(2) // inicial + recarga após excluir
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'positive' }))
    expect(logoutMock).not.toHaveBeenCalled()
    expect(wrapper.vm.excluindoId).toBeNull()
  })

  it('excluir a sessão atual desloga e redireciona para o login', async () => {
    const { wrapper, apiGet, apiDelete, routerReplace } = mountPage({
      apiGetImpl: () => Promise.resolve({ data: { success: true, sessions: sessoesMock } }),
      apiDeleteImpl: () => Promise.resolve({ data: { success: true, msg: 'Sessão encerrada com sucesso' } })
    })

    await flushPromises()
    await wrapper.vm.excluirSessao(sessoesMock[0])
    await flushPromises()

    expect(apiDelete).toHaveBeenCalledWith('/auth_sessions/1')
    expect(logoutMock).toHaveBeenCalled()
    expect(routerReplace).toHaveBeenCalledWith({ name: 'loginUser' })
    expect(apiGet).toHaveBeenCalledTimes(1) // não recarrega após encerrar a própria sessão
  })

  it('exibe notificação negativa quando o DELETE falha', async () => {
    const { wrapper, apiGet, apiDelete, notify } = mountPage({
      apiGetImpl: () => Promise.resolve({ data: { success: true, sessions: sessoesMock } }),
      apiDeleteImpl: () => Promise.reject({ response: { data: { msg: 'Sessão não encontrada' } } })
    })

    await flushPromises()
    await wrapper.vm.excluirSessao(sessoesMock[1])
    await flushPromises()

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'negative', message: 'Sessão não encontrada' }))
    expect(wrapper.vm.excluindoId).toBeNull()
  })
})
