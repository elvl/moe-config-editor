import { describe, expect, test } from 'vitest'
import { INITIAL_WINDOWS, updateWindow } from '@/domain/shortcut'
import { formatSavedEmulator, parseSavedEmulator } from '@/formats/saved-emulator'

describe('ブラウザに記憶する、ショートカットの窓の状態', () => {
  test('書いた文字を読むと、元の窓の状態に戻る', () => {
    const windows = updateWindow(INITIAL_WINDOWS, 'shortcut1', {
      visible: false,
      orientation: 'horizontal',
      label: 'key',
      outside: false,
      position: { x: 120, y: 340 },
      page: 7,
    })
    expect(parseSavedEmulator(formatSavedEmulator(windows))).toEqual({ ok: true, value: windows })
  })

  test('形が違うもの、ありえないページは読まない', () => {
    const windowsOf = (shortcut1: unknown) =>
      JSON.stringify({ version: 1, windows: { ...INITIAL_WINDOWS, shortcut1 } })
    for (const text of [
      '{',
      '{"version":1}',
      windowsOf({ ...INITIAL_WINDOWS.shortcut1, page: 11 }),
      windowsOf({ ...INITIAL_WINDOWS.shortcut1, page: 1.5 }),
      windowsOf({ ...INITIAL_WINDOWS.shortcut1, orientation: 'diagonal' }),
      windowsOf(undefined),
    ]) {
      expect({ text, result: parseSavedEmulator(text) }).toEqual({
        text,
        result: { ok: false, error: { kind: 'malformed' } },
      })
    }
  })

  test('知らない形式の番号のものは読まず、そのことを返す', () => {
    expect(parseSavedEmulator('{"version":2}')).toEqual({
      ok: false,
      error: { kind: 'unsupported-version', version: 2 },
    })
  })
})
