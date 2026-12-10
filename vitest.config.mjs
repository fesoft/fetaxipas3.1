import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Quasar injeta esse alias no build; nos testes ele precisa ser explícito.
      '#q-app': fileURLToPath(
        new URL('./node_modules/@quasar/app-vite/exports/wrappers.js', import.meta.url)
      )
    }
  },
  test: {
    environment: 'jsdom',
    globals: false,
    include: ['src/**/*.test.js'],
    env: {
      APP_TITLE: 'FETAXI - PASSAGEIRO',
      APP_TIPO_LOGIN: 'passageiro',
      BASE_URL: 'http://localhost/api',
      API_VERSION: 'api/passageiro'
    }
  }
})
