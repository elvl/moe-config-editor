// ツール自身の状態(タブの構成など)を記憶する場所。外界との境界なので、本番用とテスト用の実装を持つ(architecture.md の 4)
export interface PreferenceStorage {
  // 何も記憶していなければ null
  read(): string | null
  // 書けなければ、その理由を返す(ブラウザの容量の上限など)
  write(text: string): { ok: true } | { ok: false; message: string }
}

const STORAGE_KEY = 'moe-config-editor/workspace'

export function createLocalPreferenceStorage(): PreferenceStorage {
  return {
    read: () => localStorage.getItem(STORAGE_KEY),
    write(text) {
      try {
        localStorage.setItem(STORAGE_KEY, text)
        return { ok: true }
      } catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : String(error) }
      }
    },
  }
}
