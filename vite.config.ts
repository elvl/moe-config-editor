import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  // ファイルを相対パスで読む。GitHub Pages のサブフォルダ(/<リポジトリ名>/)でも、名前に縛られずに動く。
  // ページの切り替え(ルーター)がないので、相対パスで困らない(D-043)
  base: './',
  plugins: [vue(), vueDevTools()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
