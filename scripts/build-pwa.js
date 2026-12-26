#!/usr/bin/env node
/**
 * Incrementa a versão do aplicativo e gera o build PWA (service worker).
 *
 * Uso:
 *   node scripts/build-pwa.js            # bump patch (ex.: 3.0.0 -> 3.0.1)
 *   node scripts/build-pwa.js minor      # bump minor (ex.: 3.0.0 -> 3.1.0)
 *   node scripts/build-pwa.js major      # bump major (ex.: 3.0.0 -> 4.0.0)
 *   node scripts/build-pwa.js 3.2.1      # define versão explícita
 *   node scripts/build-pwa.js --dry      # mostra o que seria feito sem executar
 *
 * Opções:
 *   --dry   apenas calcula e exibe a nova versão, sem gravar nem compilar
 *
 * O incremento ocorre no package.json (fonte da versão). O Quasar injeta a
 * versão automaticamente no manifest e no service worker durante o build.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { bumpVersion, normalizeVersion, PATCH, MINOR, MAJOR } from './versioning.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const PACKAGE_JSON = join(ROOT, 'package.json')

const args = process.argv.slice(2)
const isDry = args.includes('--dry')

// Resolve o alvo (escala ou versão explícita) ignorando flags.
const positional = args.filter((a) => a !== '--dry')
const target = positional[0] ?? PATCH

function readPackage () {
  return JSON.parse(readFileSync(PACKAGE_JSON, 'utf8'))
}

function nextVersion (pkg) {
  const current = pkg.version
  // Se o usuário passou uma versão explícita, usa-a; caso contrário faz bump.
  const isExplicit = ![PATCH, MINOR, MAJOR].includes(target)
  return isExplicit ? normalizeVersion(target) : bumpVersion(current, target)
}

function run () {
  const pkg = readPackage()
  const current = pkg.version
  const version = nextVersion(pkg)

  console.log(`Versão atual:  ${current}`)
  console.log(`Nova versão:   ${version}`)

  if (version === current) {
    console.log('\nNada a fazer: a versão informada já é a atual.')
    process.exit(0)
  }

  if (isDry) {
    console.log('\n[--dry] Nenhuma alteração foi feita (build não executado).')
    process.exit(0)
  }

  // 1) Grava a nova versão no package.json (e no lockfile se existir).
  pkg.version = version
  writeFileSync(PACKAGE_JSON, JSON.stringify(pkg, null, 2) + '\n')

  console.log(`\npackage.json atualizado para ${version}`)

  // 2) Executa o build PWA.
  console.log('\nExecutando build PWA (quasar build -m pwa)...\n')
  const result = spawnSync('npx', ['quasar', 'build', '-m', 'pwa'], {
    cwd: ROOT,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  })

  if (result.status !== 0) {
    console.error('\nBuild PWA falhou.')
    process.exit(result.status ?? 1)
  }

  console.log(`\nBuild PWA concluído com sucesso para a versão ${version}.`)
}

try {
  run()
} catch (err) {
  console.error(`Erro: ${err.message}`)
  process.exit(1)
}
