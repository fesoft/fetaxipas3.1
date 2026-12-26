/**
 * Lógica de versionamento SemVer, separada da execução (CLI/build) para
 * permitir testes unitários.
 *
 * Formato suportado: MAJOR.MINOR.PATCH (ex.: 3.0.0)
 * - pre-release e build metadata (ex.: 3.0.0-beta.1, 3.0.0+build.5) são
 *   preservados quando uma versão explícita é fornecida; no bump automático
 *   o segmento alvo é incrementado mantendo os demais.
 */

const PATCH = 'patch'
const MINOR = 'minor'
const MAJOR = 'major'

const SEGMENTS = {
  [PATCH]: 2,
  [MINOR]: 1,
  [MAJOR]: 0
}

const VERSION_RE = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/

/**
 * Valida e normaliza uma string de versão SemVer.
 *
 * @param {string} version
 * @returns {string} versão normalizada
 * @throws {Error} se a versão for inválida
 */
export function normalizeVersion (version) {
  if (typeof version !== 'string' || !VERSION_RE.test(version.trim())) {
    throw new Error(`Versão inválida: "${version}". Use o formato MAJOR.MINOR.PATCH (ex.: 3.0.0).`)
  }
  return version.trim()
}

/**
 * Separa MAJOR.MINOR.PATCH (com metadados, se houver) em partes nomeadas.
 *
 * @param {string} version
 * @returns {{major: string, minor: string, patch: string, rest: string}}
 */
export function parseVersion (version) {
  const match = VERSION_RE.exec(version.trim())
  if (!match) throw new Error(`Versão inválida: "${version}".`)
  return {
    major: match[1],
    minor: match[2],
    patch: match[3],
    rest: version.trim().slice(match[1].length + match[2].length + match[3].length + 2)
  }
}

/**
 * Incrementa uma versão SemVer em uma das escalas: patch, minor ou major.
 *
 * @param {string} current - versão atual (ex.: "3.0.0")
 * @param {string} [target='patch'] - 'patch' | 'minor' | 'major'
 * @returns {string} nova versão (ex.: "3.0.1")
 */
export function bumpVersion (current, target = PATCH) {
  const scale = SEGMENTS[target]
  if (scale === undefined) {
    throw new Error(`Escala inválida: "${target}". Use "patch", "minor" ou "major".`)
  }

  const { major, minor, patch, rest } = parseVersion(current)
  let nextMajor = Number(major)
  let nextMinor = Number(minor)
  let nextPatch = Number(patch)

  if (scale === 0) {
    nextMajor += 1
    nextMinor = 0
    nextPatch = 0
  } else if (scale === 1) {
    nextMinor += 1
    nextPatch = 0
  } else {
    nextPatch += 1
  }

  return `${nextMajor}.${nextMinor}.${nextPatch}${rest}`
}

export { PATCH, MINOR, MAJOR }
