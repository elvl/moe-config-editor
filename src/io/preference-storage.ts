// ツール自身の状態(タブの構成など)を記憶する場所。外界との境界なので、本番用とテスト用の実装を持つ(architecture.md の 4)
export interface PreferenceStorage {
  // 何も記憶していなければ null
  read(): string | null
  // 書けなければ、その理由を返す(ブラウザの容量の上限など)
  write(text: string): { ok: true } | { ok: false; message: string }
}

// localStorage の、記憶するものごとの名前
export const STORAGE_KEYS = {
  workspace: 'moe-config-editor/workspace',
  emulator: 'moe-config-editor/emulator',
  aliases: 'moe-config-editor/aliases',
  theme: 'moe-config-editor/theme',
  welcome: 'moe-config-editor/welcome',
} as const

export function createLocalPreferenceStorage(
  key: (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS],
): PreferenceStorage {
  return {
    read: () => localStorage.getItem(key),
    write(text) {
      try {
        localStorage.setItem(key, text)
        return { ok: true }
      } catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : String(error) }
      }
    },
  }
}
