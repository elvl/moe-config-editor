import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { createLocalPreferenceStorage } from '@/io/preference-storage'
import { useWorkspaceStore } from '@/stores/workspace'
import './styles/main.css'

const app = createApp(App)

app.use(createPinia())

// 合成ルート。タブの構成はブラウザの localStorage に記憶する(D-024)
useWorkspaceStore().connectStorage(createLocalPreferenceStorage())

app.mount('#app')
