import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, test } from 'vitest'
import { formatSavedTheme, parseSavedTheme } from '@/formats/saved-theme'
import { createMemoryPreferenceStorage } from '@/io/memory-preference-storage'
import { useStatusLogStore } from '@/stores/status-log'
import { useThemeStore } from '@/stores/theme'
import { TEXT } from '@/text/text'

describe('画面の色', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test('記憶がなければ OS の設定に合わせ、まだ記憶しない', () => {
    const storage = createMemoryPreferenceStorage(null)
    const theme = useThemeStore()
    theme.connectStorage(storage, 'light')
    expect(theme.theme).toBe('light')
    expect(storage.read()).toBeNull()
  })

  test('記憶していれば、OS の設定より記憶を使う', () => {
    const theme = useThemeStore()
    theme.connectStorage(createMemoryPreferenceStorage(formatSavedTheme('dark')), 'light')
    expect(theme.theme).toBe('dark')
  })

  test('切り替えると、選んだほうを記憶する', () => {
    const storage = createMemoryPreferenceStorage(null)
    const theme = useThemeStore()
    theme.connectStorage(storage, 'dark')
    theme.toggle()
    expect(theme.theme).toBe('light')
    expect(parseSavedTheme(storage.read() ?? '')).toEqual({ ok: true, value: 'light' })
  })

  test('記憶が壊れていたら、OS の設定に合わせ、ステータスログで知らせる', () => {
    const theme = useThemeStore()
    theme.connectStorage(createMemoryPreferenceStorage('{'), 'dark')
    expect(theme.theme).toBe('dark')
    expect(useStatusLogStore().entries.at(-1)?.message).toBe(TEXT.statusLog.savedThemeMalformed)
  })
})
