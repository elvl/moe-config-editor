import { defineStore } from 'pinia'
import { ref } from 'vue'
import { formatSavedTheme, parseSavedTheme, type Theme } from '@/formats/saved-theme'
import type { PreferenceStorage } from '@/io/preference-storage'
import { useStatusLogStore } from '@/stores/status-log'
import { TEXT } from '@/text/text'

// 画面の色(ライトかダークか。D-041)。見た目は palette の変数をまるごと差し替えて変える

export const useThemeStore = defineStore('theme', () => {
  const statusLog = useStatusLogStore()

  const theme = ref<Theme>('dark')

  let storage: PreferenceStorage | null = null

  // system は OS の設定。選んだことがなければ、それに合わせる。
  // 選ぶまでは記憶しない。OS の設定を変えたら、次に開いたときにそれに合わせるため
  function connectStorage(next: PreferenceStorage, system: Theme) {
    storage = next
    theme.value = system
    const text = storage.read()
    if (text === null) return
    const saved = parseSavedTheme(text)
    if (!saved.ok) {
      statusLog.post('error', TEXT.statusLog.savedThemeMalformed)
      return
    }
    theme.value = saved.value
  }

  function toggle() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
    const written = storage?.write(formatSavedTheme(theme.value))
    if (written && !written.ok)
      statusLog.post('error', TEXT.statusLog.themeNotSaved(written.message))
  }

  return { theme, connectStorage, toggle }
})
