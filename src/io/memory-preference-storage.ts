import type { PreferenceStorage } from '@/io/preference-storage'

// テスト用。最後に書いた文字を、外から見られるようにする
export function createMemoryPreferenceStorage(
  initial: string | null = null,
): PreferenceStorage & { saved(): string | null } {
  let text = initial
  return {
    read: () => text,
    write(next) {
      text = next
      return { ok: true }
    },
    saved: () => text,
  }
}
