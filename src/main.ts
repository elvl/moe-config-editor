import { createApp, watchEffect } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { STORAGE_KEYS, createLocalPreferenceStorage } from '@/io/preference-storage'
import { useAliasesStore } from '@/stores/aliases'
import { useEmulatorStore } from '@/stores/emulator'
import { useThemeStore } from '@/stores/theme'
import { useWelcomeStore } from '@/stores/welcome'
import { useWorkspaceStore } from '@/stores/workspace'
import { TEXT } from '@/text/text'
import './styles/main.css'

// ページのタイトルも文言なので、TEXT から入れる(D-035)
document.title = TEXT.app.title

const app = createApp(App)

app.use(createPinia())

// 合成ルート。タブの構成はブラウザの localStorage に記憶する(D-024)
useWorkspaceStore().connectStorage(createLocalPreferenceStorage(STORAGE_KEYS.workspace))
// ショートカットの窓の状態は、タブの構成とは別に記憶する(D-033)
useEmulatorStore().connectStorage(createLocalPreferenceStorage(STORAGE_KEYS.emulator))
// キーのエイリアスも、使う人の機器に合わせた好みなので別に記憶する(D-036)
useAliasesStore().connectStorage(createLocalPreferenceStorage(STORAGE_KEYS.aliases))
// 初めて開いた人への案内を読んだか(D-055)
useWelcomeStore().connectStorage(createLocalPreferenceStorage(STORAGE_KEYS.welcome))

// 画面の色は <html> の data-theme で palette を差し替える(D-041)。
// 描く前に付けておく。でないと、開いた瞬間にもう一方の色が見える
const theme = useThemeStore()
const systemTheme = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
theme.connectStorage(createLocalPreferenceStorage(STORAGE_KEYS.theme), systemTheme)
watchEffect(() => {
  document.documentElement.dataset.theme = theme.theme
})

app.mount('#app')
