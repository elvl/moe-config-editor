import { describe, expect, test } from 'vitest'
import { formatSavedTheme, parseSavedTheme } from '@/formats/saved-theme'

describe('ブラウザに記憶する、画面の色(ライトかダークか)', () => {
  test('書いた文字を読むと、元の色に戻る', () => {
    for (const theme of ['light', 'dark'] as const) {
      expect(parseSavedTheme(formatSavedTheme(theme))).toEqual({ ok: true, value: theme })
    }
  })

  test('形が違うもの、知らない色は読まない', () => {
    for (const text of ['{', '{"version":1}', '{"version":1,"theme":"blue"}', '"dark"']) {
      expect({ text, result: parseSavedTheme(text) }).toEqual({
        text,
        result: { ok: false, error: { kind: 'malformed' } },
      })
    }
  })

  test('知らない形式の番号のものは読まず、そのことを返す', () => {
    expect(parseSavedTheme('{"version":2,"theme":"dark"}')).toEqual({
      ok: false,
      error: { kind: 'unsupported-version', version: 2 },
    })
  })
})
