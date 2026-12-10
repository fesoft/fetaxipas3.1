// Testes de componente de src/components/AppSenhaCriterios.vue
//
// A lista deve refletir em tempo real o atendimento de cada critério de senha,
// exibindo check_circle (positive) quando atendido e cancel (negative) quando
// não atendido.
import { describe, it, expect, vi } from 'vitest'

vi.mock('quasar', () => ({
  LocalStorage: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn() },
  SessionStorage: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn() },
  Platform: { is: { mobile: false } },
}))

vi.mock('xlsx', () => ({
  default: { utils: {} },
}))

import { mount } from '@vue/test-utils'
import AppSenhaCriterios from '@/components/AppSenhaCriterios.vue'

const QIconStub = {
  name: 'QIcon',
  props: {
    name: String,
    color: String,
  },
  template: '<i :data-icon="name" :data-color="color"></i>',
}

const mountComponent = (props = {}) => mount(AppSenhaCriterios, {
  props,
  global: {
    components: { 'q-icon': QIconStub },
  },
})

const icones = (wrapper) => wrapper.findAll('[data-icon]')

describe('AppSenhaCriterios', () => {
  it('exibe os 5 critérios desmarcados quando a senha está vazia', () => {
    const wrapper = mountComponent({ senha: '', usuario: 'joao' })
    const icons = icones(wrapper)

    expect(icons).toHaveLength(5)
    expect(icons.every((icon) => icon.attributes('data-icon') === 'cancel')).toBe(true)
    expect(icons.every((icon) => icon.attributes('data-color') === 'negative')).toBe(true)
  })

  it('marca todos os critérios quando a senha atende às regras', () => {
    const wrapper = mountComponent({ senha: 'Abr4cad3br@', usuario: 'joao' })
    const icons = icones(wrapper)

    expect(icons).toHaveLength(5)
    expect(icons.every((icon) => icon.attributes('data-icon') === 'check_circle')).toBe(true)
    expect(icons.every((icon) => icon.attributes('data-color') === 'positive')).toBe(true)
  })

  it('atualiza os ícones quando a senha muda', async () => {
    const wrapper = mountComponent({ senha: '', usuario: '' })
    expect(icones(wrapper).every((icon) => icon.attributes('data-icon') === 'cancel')).toBe(true)

    await wrapper.setProps({ senha: 'Abr4cad3br@' })
    expect(icones(wrapper).every((icon) => icon.attributes('data-icon') === 'check_circle')).toBe(true)
  })

  it('marca apenas o critério violado como não atendido', () => {
    // Sequência alfabética (xyz) viola somente o critério 3.
    const wrapper = mountComponent({ senha: 'Xyz4kd9p@', usuario: '' })

    expect(icones(wrapper).map((icon) => icon.attributes('data-icon'))).toEqual([
      'check_circle',
      'check_circle',
      'cancel',
      'check_circle',
      'check_circle',
    ])
  })
})
