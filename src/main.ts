import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { STORAGE_KEYS, createLocalPreferenceStorage } from '@/io/preference-storage'
import { useEmulatorStore } from '@/stores/emulator'
import { useWorkspaceStore } from '@/stores/workspace'
import './styles/main.css'

const app = createApp(App)

app.use(createPinia())

// 合成ルート。タブの構成はブラウザの localStorage に記憶する(D-024)
useWorkspaceStore().connectStorage(createLocalPreferenceStorage(STORAGE_KEYS.workspace))
// ショートカットの窓の状態は、タブの構成とは別に記憶する(D-033)
useEmulatorStore().connectStorage(createLocalPreferenceStorage(STORAGE_KEYS.emulator))

app.mount('#app')
