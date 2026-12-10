/**
 * Utilitários para o manifest do PWA.
 *
 * O Quasar injeta por padrão `display_override: ['fullscreen', 'minimal-ui']`
 * no manifest gerado (ver `@quasar/app-vite/lib/modes/pwa/pwa-utils.js`).
 * No Android, `display_override: 'fullscreen'` faz o PWA instalado abrir em
 * tela cheia, escondendo a barra de navegação do sistema (botões voltar/
 * início/recentes) na parte inferior da tela.
 *
 * Estas funções garantem que o `display_override` nunca contenha `fullscreen`,
 * mantendo a barra de navegação do sistema visível no rodapé.
 */

const FORBIDDEN_DISPLAY_MODE = 'fullscreen'
const STANDALONE_DISPLAY_MODE = 'standalone'

/**
 * Remove o modo "fullscreen" do `display_override` de um manifest PWA.
 *
 * IMPORTANTE: esta função muta o objeto recebido (e o retorna) — exatamente
 * o que o hook `extendPWAManifestJson` do Quasar espera, pois ele usa
 * webpack-merge para combinar o retorno e webpack-merge apenas concatena
 * arrays (não remove itens). Mutar o `json` recebido é o único caminho
 * confiável para eliminar o "fullscreen".
 *
 * Comportamento:
 * - Remove "fullscreen" do array.
 * - Se o array resultante não contiver "standalone" (ex.: sobrou apenas
 *   "minimal-ui"), a propriedade é removida inteira, de modo que o browser
 *   use o fallback `display: "standalone"` — evitando também o browser
 *   chrome do "minimal-ui" no iOS e mantendo os botões do sistema visíveis.
 * - Se o array resultante contiver "standalone", ele é mantido.
 *
 * @param {object} manifest - Manifest PWA (parcial ou completo)
 * @returns {object} O mesmo manifest, sem "fullscreen" no display_override
 */
export function removeFullscreenDisplayOverride(manifest) {
  if (Array.isArray(manifest.display_override)) {
    const safeDisplayOverride = manifest.display_override.filter(
      mode => mode !== FORBIDDEN_DISPLAY_MODE
    )

    if (safeDisplayOverride.includes(STANDALONE_DISPLAY_MODE)) {
      manifest.display_override = safeDisplayOverride
    } else {
      // Sem "standalone" restante: remove a propriedade para que o browser
      // use o fallback `display` (standalone).
      delete manifest.display_override
    }
  }

  return manifest
}

/**
 * Aplica as correções de segurança ao manifest PWA final.
 *
 * Ideal para ser usada no `extendPWAManifestJson` do quasar.config.js.
 * Recebe o manifest que o Quasar já montou (com os defaults injetados) e
 * garante que não haja "fullscreen" no display_override.
 *
 * @param {object} manifest - Manifest gerado pelo Quasar
 * @returns {object} O mesmo manifest, corrigido
 */
export function getSafePwaManifest(manifest) {
  return removeFullscreenDisplayOverride(manifest)
}
