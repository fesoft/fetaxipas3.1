#!/bin/bash

# Script de migração para @quasar/app-vite v3.0.0-rc.1
# Execute na raiz do projeto Quasar.

set -e  # Interrompe o script em caso de erro

echo "🚀 Iniciando migração para @quasar/app-vite v3..."

# 1. Atualizar package.json (backup e atualização)
BACKUP_DIR="./backup_migracao_$(date +%Y%m%d_%H%M%S)"
echo "📁 Criando backup em $BACKUP_DIR"
mkdir -p "$BACKUP_DIR"
if [ -f "package.json" ]; then
    cp package.json "$BACKUP_DIR/"
    echo "📦 Atualizando package.json: @quasar/app-vite para ^3.0.0-rc.1 e vue-router para ^5.6.3"
    # Usa sed para substituir a versão e garantir vue-router
    sed -i.bak 's/"@quasar\/app-vite": "[^"]*"/"@quasar\/app-vite": "^3.0.0-rc.1"/' package.json
    # Verifica se vue-router está presente, senão adiciona
    if ! grep -q '"vue-router"' package.json; then
        sed -i '/"dependencies": {/a \    "vue-router": "^5.0.0",' package.json
    else
        sed -i 's/"vue-router": "[^"]*"/"vue-router": "^5.0.0"/' package.json
    fi
    # Remove dependências de modo que serão movidas
    echo "   Removendo dependências de modo do package.json raiz..."
    jq 'del(.dependencies["@quasar/ssr-helpers"])' package.json > temp.json && mv temp.json package.json
    jq 'del(.dependencies["electron"], .dependencies["electron-builder"], .devDependencies["@types/electron"])' package.json > temp.json && mv temp.json package.json || true
fi

# 2. Substituir aliases de importação
echo "🔄 Substituindo aliases de importação obsoletos..."
find ./src -type f \( -name "*.vue" -o -name "*.js" -o -name "*.ts" -o -name "*.jsx" -o -name "*.tsx" \) | while read -r file; do
    sed -i.bak -E \
        -e 's|app/|@/|g' \
        -e 's|src/|@/|g' \
        -e 's|components/|@/components/|g' \
        -e 's|layouts/|@/layouts/|g' \
        -e 's|pages/|@/pages/|g' \
        -e 's|assets/|@/assets/|g' \
        -e 's|boot/|@/boot/|g' \
        -e 's|stores/|@/stores/|g' \
        -e 's|~assets/|~@/assets/|g' \
        -e 's|@/@/|@/|g' \
        "$file"
    rm -f "${file}.bak"
done

# 3. Substituir process.env por import.meta.env
echo "🔄 Substituindo process.env por import.meta.env..."
find ./src -type f \( -name "*.vue" -o -name "*.js" -o -name "*.ts" -o -name "*.jsx" -o -name "*.tsx" \) -o -path "./quasar.config.*" | while read -r file; do
    sed -i.bak -E \
        -e 's/process\.env/import.meta.env/g' \
        -e 's/import\.meta\.env\.DEV/import.meta.env.QUASAR_DEV/g' \
        -e 's/import\.meta\.env\.PROD/import.meta.env.QUASAR_PROD/g' \
        -e 's/import\.meta\.env\.DEBUGGING/import.meta.env.QUASAR_DEBUG/g' \
        -e 's/import\.meta\.env\.MODE/import.meta.env.QUASAR_MODE/g' \
        -e 's/import\.meta\.env\.CLIENT/import.meta.env.QUASAR_CLIENT/g' \
        -e 's/import\.meta\.env\.SERVER/import.meta.env.QUASAR_SERVER/g' \
        "$file"
    rm -f "${file}.bak"
done

# 4. Atualizar env.d.ts para TypeScript
echo "🔄 Atualizando env.d.ts para TypeScript..."
if [ -f "env.d.ts" ]; then
    cp env.d.ts "$BACKUP_DIR/"
    cat > env.d.ts << 'EOF'
/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Adicione suas variáveis de ambiente personalizadas aqui
  // readonly MY_VAR: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
EOF
else
    echo "⚠️ env.d.ts não encontrado. Criando um novo..."
    cat > env.d.ts << 'EOF'
/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Adicione suas variáveis de ambiente personalizadas aqui
  // readonly MY_VAR: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
EOF
fi

# 5. Mover dependências de modo para src-*/package.json
echo "📦 Movendo dependências de modo para diretórios específicos..."
MOVE_DEPS=("pwa" "ssr" "electron" "bex")
for MODE in "${MOVE_DEPS[@]}"; do
    MODE_DIR="src-${MODE}"
    if [ -d "$MODE_DIR" ]; then
        echo "   Processando $MODE_DIR..."
        # Cria package.json se não existir
        if [ ! -f "$MODE_DIR/package.json" ]; then
            cat > "$MODE_DIR/package.json" << EOF
{
  "name": "quasar-${MODE}-app",
  "version": "1.0.0",
  "description": "Quasar ${MODE^^} dependencies",
  "private": true,
  "type": "module",
  "devDependencies": {}
}
EOF
        fi
        # Aqui você pode adicionar lógica para extrair dependências do package.json raiz
        # e adicionar ao src-${MODE}/package.json. Este é um exemplo genérico.
    fi
done

# 6. Ajustes PWA (mover service worker)
echo "⚙️ Ajustando estrutura PWA..."
if [ -d "src-pwa" ]; then
    echo "   Movendo service worker para src-pwa/sw/"
    mkdir -p "src-pwa/sw"
    if [ -f "src-pwa/custom-service-worker.js" ]; then
        git mv src-pwa/custom-service-worker.js src-pwa/sw/custom-sw.js 2>/dev/null || mv src-pwa/custom-service-worker.js src-pwa/sw/custom-sw.js
    fi
    if [ -f "src-pwa/custom-service-worker.ts" ]; then
        git mv src-pwa/custom-service-worker.ts src-pwa/sw/custom-sw.ts 2>/dev/null || mv src-pwa/custom-service-worker.ts src-pwa/sw/custom-sw.ts
    fi
    if [ -f "src-pwa/tsconfig.json" ]; then
        git mv src-pwa/tsconfig.json src-pwa/sw/tsconfig.json 2>/dev/null || mv src-pwa/tsconfig.json src-pwa/sw/tsconfig.json
        cat > src-pwa/sw/tsconfig.json << 'EOF'
{
  "extends": "../../.quasar/tsconfig.pwa-sw.json"
}
EOF
    fi
fi

# 7. Ajustes Electron
echo "⚙️ Ajustando estrutura Electron..."
if [ -d "src-electron" ]; then
    echo "   Movendo ícones e ajustando preload..."
    mkdir -p "src-electron/electron-assets"
    if [ -d "src-electron/icons" ]; then
        git mv src-electron/icons/* src-electron/electron-assets/ 2>/dev/null || mv src-electron/icons/* src-electron/electron-assets/ 2>/dev/null || true
    fi
    # Ajustar electron-preload
    if [ -f "src-electron/electron-preload.js" ] || [ -f "src-electron/electron-preload.ts" ]; then
        sed -i.bak -E 's|process\.env\.QUASAR_ELECTRON_PRELOAD_EXTENSION|".cjs"|g' src-electron/electron-preload.* 2>/dev/null || true
        sed -i.bak -E 's|process\.env\.APP_URL|import.meta.env.QUASAR_APP_URL|g' src-electron/electron-main.* 2>/dev/null || true
        sed -i.bak -E 's|process\.env\.DEV|import.meta.env.QUASAR_DEV|g' src-electron/electron-main.* 2>/dev/null || true
        rm -f src-electron/*.bak
    fi
fi

# 8. Ajustes Capacitor
echo "⚙️ Ajustando Capacitor (se aplicável)..."
if [ -d "src-capacitor" ] && [ -f "src-capacitor/capacitor.config.json" ]; then
    echo "   Convertendo capacitor.config.json para capacitor.config.js/ts..."
    # Detecta se é TypeScript
    if [ -f "tsconfig.json" ]; then
        CONFIG_FILE="src-capacitor/capacitor.config.ts"
        echo "import { defineCapacitorConfig } from '@quasar/app-vite/capacitor';" > "$CONFIG_FILE"
        echo "" >> "$CONFIG_FILE"
        echo "export default defineCapacitorConfig({" >> "$CONFIG_FILE"
        # Extrai valores do JSON existente
        APP_ID=$(grep -o '"appId": "[^"]*"' src-capacitor/capacitor.config.json | cut -d '"' -f 4)
        APP_NAME=$(grep -o '"appName": "[^"]*"' src-capacitor/capacitor.config.json | cut -d '"' -f 4)
        echo "  appId: '$APP_ID'," >> "$CONFIG_FILE"
        echo "  appName: '$APP_NAME'," >> "$CONFIG_FILE"
        echo "});" >> "$CONFIG_FILE"
    else
        CONFIG_FILE="src-capacitor/capacitor.config.js"
        echo "const { defineCapacitorConfig } = require('@quasar/app-vite/capacitor');" > "$CONFIG_FILE"
        echo "" >> "$CONFIG_FILE"
        echo "module.exports = defineCapacitorConfig({" >> "$CONFIG_FILE"
        # Extrai valores do JSON existente
        APP_ID=$(grep -o '"appId": "[^"]*"' src-capacitor/capacitor.config.json | cut -d '"' -f 4)
        APP_NAME=$(grep -o '"appName": "[^"]*"' src-capacitor/capacitor.config.json | cut -d '"' -f 4)
        echo "  appId: '$APP_ID'," >> "$CONFIG_FILE"
        echo "  appName: '$APP_NAME'," >> "$CONFIG_FILE"
        echo "});" >> "$CONFIG_FILE"
    fi
    # Remove o arquivo JSON antigo
    rm src-capacitor/capacitor.config.json
fi

# 9. Atualizar quasar.config.* (remover propriedades obsoletas)
echo "⚙️ Atualizando quasar.config.js/ts..."
if [ -f "quasar.config.js" ]; then
    cp quasar.config.js "$BACKUP_DIR/"
    sed -i.bak -E \
        -e '/vueOptionsAPI:/d' \
        -e '/polyfillModulePreload:/d' \
        -e '/rawDefine:/d' \
        -e '/analyze:/d' \
        quasar.config.js
    rm -f quasar.config.js.bak
elif [ -f "quasar.config.ts" ]; then
    cp quasar.config.ts "$BACKUP_DIR/"
    sed -i.bak -E \
        -e '/vueOptionsAPI:/d' \
        -e '/polyfillModulePreload:/d' \
        -e '/rawDefine:/d' \
        -e '/analyze:/d' \
        quasar.config.ts
    rm -f quasar.config.ts.bak
fi

# 10. Limpeza de arquivos de backup gerados pelo sed
echo "🧹 Limpando arquivos temporários..."
find . -name "*.bak" -type f -delete

# 11. Mensagem final
echo "✅ Migração concluída! Revise as alterações e execute:"
echo "   pnpm install   # ou npm install / yarn install"
echo "   quasar prepare"
echo "   Reinicie sua IDE."
echo "📖 Consulte o guia oficial para mais detalhes: https://quasar.dev/quasar-cli-vite/upgrade-guide"
