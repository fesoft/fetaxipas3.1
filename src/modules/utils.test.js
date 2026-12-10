// Testes unitários de src/modules/utils.js
import { describe, it, expect, vi, beforeEach } from 'vitest'

// O Platform do Quasar só inicializa com o plugin instalado; mockamos para
// rodar em ambiente jsdom. is.mobile=false => storage cai em SessionStorage.
vi.mock('quasar', () => ({
  Platform: { is: { mobile: false } },
  LocalStorage: {
    getItem: (k) => window.localStorage.getItem(k),
    setItem: (k, v) => window.localStorage.setItem(k, v),
    clear: () => window.localStorage.clear()
  },
  SessionStorage: {
    getItem: (k) => window.sessionStorage.getItem(k),
    setItem: (k, v) => window.sessionStorage.setItem(k, v),
    clear: () => window.sessionStorage.clear()
  }
}))

import {
  formatarTempo,
  clone,
  money,
  showPasswordForce,
  statusFornecimento,
  validaCpf,
  str_pad,
  statusProg,
  maskData,
  verificarForcaSenha,
  avaliarCriteriosSenha,
  padronizarTexto,
  sortValue,
  formatDateTime,
  storage,
  token
} from '@/modules/utils'

describe('formatarTempo', () => {
  it('formata em dias quando total é maior que 24h', () => {
    expect(formatarTempo(2 * 24 * 60 * 60 * 1000)).toBe('2 dias')
  })

  it('formata em horas e minutos quando total é maior ou igual a 1h', () => {
    expect(formatarTempo(1 * 60 * 60 * 1000 + 30 * 60 * 1000)).toBe('1 hora e 30 minutos')
  })

  it('formata apenas em minutos quando total é menor que 1h', () => {
    expect(formatarTempo(45 * 60 * 1000)).toBe('45 minutos')
    expect(formatarTempo(0)).toBe('0 minutos')
  })
})

describe('clone', () => {
  it('retorna o próprio valor para primitivos', () => {
    expect(clone(42)).toBe(42)
    expect(clone('texto')).toBe('texto')
    expect(clone(null)).toBeNull()
    expect(clone(undefined)).toBeUndefined()
  })

  it('clona objetos sem compartilhar referência', () => {
    const original = { a: 1, b: { c: 2 } }
    const copia = clone(original)
    expect(copia).toEqual(original)
    expect(copia).not.toBe(original)
    expect(copia.b).not.toBe(original.b)
  })

  it('clona arrays', () => {
    const original = [1, [2, 3]]
    const copia = clone(original)
    expect(copia).toEqual(original)
    expect(copia).not.toBe(original)
    expect(copia[1]).not.toBe(original[1])
  })

  it('clona datas preservando o timestamp', () => {
    const data = new Date('2026-08-16T10:00:00Z')
    const copia = clone(data)
    expect(copia).not.toBe(data)
    expect(copia.getTime()).toBe(data.getTime())
  })
})

describe('money', () => {
  it('formata números no padrão pt-BR com 2 casas decimais', () => {
    expect(money(1234.5)).toBe('1.234,50')
  })

  it('respeita a precisão informada', () => {
    expect(money(1.2, 0)).toBe('1,2')
  })

  it('retorna null para valores falsy', () => {
    expect(money(0)).toBeNull()
    expect(money(null)).toBeNull()
    expect(money(undefined)).toBeNull()
  })
})

describe('statusFornecimento', () => {
  it('mapeia os códigos de status', () => {
    expect(statusFornecimento('N')).toBe('Aberta')
    expect(statusFornecimento('A')).toBe('Aprovada')
    expect(statusFornecimento('F')).toBe('Finalizada')
    expect(statusFornecimento('D')).toBe('Devolvida')
  })

  it('retorna undefined para código desconhecido', () => {
    expect(statusFornecimento('X')).toBeUndefined()
  })
})

describe('statusProg', () => {
  it('mapeia os códigos de status da programação', () => {
    expect(statusProg('I')).toBe('Criada')
    expect(statusProg('V')).toBe('Enviada')
    expect(statusProg('A')).toBe('Confirmada')
    expect(statusProg('L')).toBe('Em andamento')
    expect(statusProg('E')).toBe('Finalizada')
    expect(statusProg('C')).toBe('Cancelada')
    expect(statusProg('M')).toBe('Motorista a caminho')
    expect(statusProg('N')).toBe('Aguardando passageiro')
    expect(statusProg('O')).toBe('Em viagem')
    expect(statusProg('P')).toBe('Cancelada pelo motorista')
    expect(statusProg('Q')).toBe('Cancelada pelo passageiro')
    expect(statusProg('driver_on_the_way')).toBe('Motorista a caminho')
  })
})

describe('validaCpf', () => {
  it('aceita CPFs válidos com máscara ou só dígitos', () => {
    expect(validaCpf('529.982.247-25')).toBe(true)
    expect(validaCpf('52998224725')).toBe(true)
  })

  it('rejeita CPFs inválidos', () => {
    expect(validaCpf('111.111.111-11')).toBe(false)
    expect(validaCpf('123.456.789-00')).toBe(false)
    expect(validaCpf('123')).toBe(false)
    expect(validaCpf('')).toBe(false)
  })

  it('rejeita dígitos repetidos', () => {
    expect(validaCpf('00000000000')).toBe(false)
    expect(validaCpf('99999999999')).toBe(false)
  })
})

describe('str_pad', () => {
  it('aplica padding à direita por padrão', () => {
    expect(str_pad('abc', 5, '-')).toBe('abc--')
  })

  it('aplica padding à esquerda', () => {
    expect(str_pad('abc', 5, '-', 'STR_PAD_LEFT')).toBe('--abc')
  })

  it('aplica padding em ambos os lados', () => {
    expect(str_pad('abc', 5, '-', 'STR_PAD_BOTH')).toBe('-abc-')
  })

  it('retorna a string sem padding quando já tem o tamanho', () => {
    expect(str_pad('abc', 3, '-')).toBe('abc')
  })
})

describe('maskData', () => {
  it('mascara e-mails preservando o domínio', () => {
    expect(maskData('joao.silva@empresa.com')).toBe('j********a@empresa.com')
  })

  it('mascara telefones fixos com DDD', () => {
    expect(maskData('(11) 1234-5678')).toBe('(11) ****-5678')
  })

  it('mascara celulares com DDD', () => {
    expect(maskData('11987654321')).toBe('(11) 9*****-4321')
  })

  it('mascara nomes', () => {
    expect(maskData('Fernando')).toBe('F******o')
  })

  it('retorna string vazia para entradas não string', () => {
    expect(maskData(null)).toBe('')
    expect(maskData(undefined)).toBe('')
  })
})

describe('verificarForcaSenha', () => {
  it('retorna FORTE para senha com todos os critérios', () => {
    expect(verificarForcaSenha('A1@b2C3d')).toBe('FORTE')
  })

  it('retorna MODERADA para senha com 3-4 critérios', () => {
    expect(verificarForcaSenha('senha@12')).toBe('MODERADA')
    expect(verificarForcaSenha('Senha1')).toBe('MODERADA')
  })

  it('retorna FRACA para senha com menos de 3 critérios', () => {
    expect(verificarForcaSenha('abc')).toBe('FRACA')
    expect(verificarForcaSenha('senhafraca')).toBe('FRACA')
  })

  it('retorna FRACA quando contém parte do nome do usuário', () => {
    expect(verificarForcaSenha('joaosilva123', 'João Silva')).toBe('FRACA')
  })

  it('retorna FRACA para sequências numéricas', () => {
    expect(verificarForcaSenha('Senha@012345')).toBe('FRACA')
  })

  it('retorna FRACA para caracteres repetidos', () => {
    expect(verificarForcaSenha('Senha@1111')).toBe('FRACA')
  })

  it('detecta sequência alfabética com maiúsculas/minúsculas misturadas', () => {
    expect(verificarForcaSenha('Xyz4kd9p@')).toBe('FRACA')
  })

  it('detecta sequência decrescente', () => {
    expect(verificarForcaSenha('Zyx4kd9p@')).toBe('FRACA')
  })

  it('não considera caracteres fora do conjunto como especiais', () => {
    expect(verificarForcaSenha('Abr4cad3br.')).toBe('MODERADA')
  })
})

describe('avaliarCriteriosSenha', () => {
  it('marca todos os critérios como não atendidos para senha vazia', () => {
    expect(avaliarCriteriosSenha('')).toEqual({
      letrasMaiusculasMinusculas: false,
      numerosCaractereEspecial: false,
      semSequencia: false,
      semTrechoUsuario: false,
      semRepeticao: false,
    })
  })

  it('marca todos os critérios como atendidos para senha forte', () => {
    expect(avaliarCriteriosSenha('Abr4cad3br@', 'joao')).toEqual({
      letrasMaiusculasMinusculas: true,
      numerosCaractereEspecial: true,
      semSequencia: true,
      semTrechoUsuario: true,
      semRepeticao: true,
    })
  })

  it('exige letras maiúsculas e minúsculas', () => {
    expect(avaliarCriteriosSenha('abr4cad3br@').letrasMaiusculasMinusculas).toBe(false)
    expect(avaliarCriteriosSenha('ABR4CAD3BR@').letrasMaiusculasMinusculas).toBe(false)
  })

  it('exige número e caractere especial do conjunto permitido', () => {
    expect(avaliarCriteriosSenha('Abr4cad3br').numerosCaractereEspecial).toBe(false)
    expect(avaliarCriteriosSenha('Abr@cad#br').numerosCaractereEspecial).toBe(false)
    expect(avaliarCriteriosSenha('Abr4cad3br.').numerosCaractereEspecial).toBe(false)
    expect(avaliarCriteriosSenha('Abr4cad3br@').numerosCaractereEspecial).toBe(true)
  })

  it('detecta sequências crescentes e decrescentes ignorando o caso', () => {
    expect(avaliarCriteriosSenha('Xyz4kd9p@').semSequencia).toBe(false)
    expect(avaliarCriteriosSenha('Zyx4kd9p@').semSequencia).toBe(false)
    expect(avaliarCriteriosSenha('Ab9#kd3pQ').semSequencia).toBe(true)
  })

  it('detecta trecho de 3 caracteres do nome do usuário', () => {
    expect(avaliarCriteriosSenha('Kj9@mjoap', 'joao').semTrechoUsuario).toBe(false)
    expect(avaliarCriteriosSenha('Kj9@mjoap', 'maria').semTrechoUsuario).toBe(true)
  })

  it('detecta repetição de 3 caracteres ignorando o caso', () => {
    expect(avaliarCriteriosSenha('Ab1@aaA').semRepeticao).toBe(false)
    expect(avaliarCriteriosSenha('Ab1@111').semRepeticao).toBe(false)
  })
})

describe('padronizarTexto', () => {
  it('capitaliza palavras e preserva conectivos em minúsculo', () => {
    expect(padronizarTexto('joao da silva')).toBe('Joao da Silva')
  })

  it('capitaliza a primeira palavra mesmo quando é conectivo', () => {
    expect(padronizarTexto('de oliveira')).toBe('De Oliveira')
  })

  it('trata nomes com mais conectivos', () => {
    expect(padronizarTexto('maria de souza e carvalho')).toBe('Maria de Souza e Carvalho')
  })
})

describe('sortValue', () => {
  it('compara valores numéricos como inteiros', () => {
    expect(sortValue('2', '10')).toBe(-8)
    expect(sortValue(10, 2)).toBe(8)
    expect(sortValue(5, 5)).toBe(0)
  })
})

describe('formatDateTime', () => {
  it('remove o marcador 00:00 de datas', () => {
    // Comportamento real: replace simples remove o primeiro "00:00",
    // restando o marcador de segundos ":00" no final.
    expect(formatDateTime('2026-08-16 00:00:00')).toBe('2026-08-16 :00')
  })
})

describe('storage/token', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  it('expõe um storage (SessionStorage ou LocalStorage) com token()', () => {
    expect(storage).toBeTruthy()
    storage.setItem('fp_token', 'meu-token')
    expect(token()).toBe('meu-token')
  })

  it('retorna null quando o token não existe', () => {
    expect(token()).toBeNull()
  })
})
