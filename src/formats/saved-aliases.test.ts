import { describe, expect, test } from 'vitest'
import { formatSavedAliases, parseSavedAliases, type SavedAliases } from '@/formats/saved-aliases'

describe('ブラウザに記憶する、キーのエイリアス', () => {
  test('書いた文字を読むと、元のエイリアスに戻る', () => {
    const aliases: SavedAliases = {
      enabled: true,
      rows: [
        { key: 'NPAD1', label: { kind: 'icon', icon: 'side-front' } },
        { key: 'CTRL+ALT+x', label: { kind: 'text', text: 'パッド1' } },
        { key: 'NPAD2', label: null },
        { key: null, label: { kind: 'icon', icon: 'wheel-up' } },
      ],
    }
    expect(parseSavedAliases(formatSavedAliases(aliases))).toEqual({ ok: true, value: aliases })
  })

  test('形が違うもの、知らないアイコンは読まない', () => {
    const rowsOf = (row: unknown) => JSON.stringify({ version: 1, enabled: false, rows: [row] })
    for (const text of [
      '{',
      '{"version":1}',
      rowsOf({ key: 'NPAD1', label: { kind: 'icon', icon: 'side-middle' } }),
      rowsOf({ key: 'NPAD1', label: { kind: 'text' } }),
      rowsOf({ key: 1, label: null }),
    ]) {
      expect({ text, result: parseSavedAliases(text) }).toEqual({
        text,
        result: { ok: false, error: { kind: 'malformed' } },
      })
    }
  })

  test('知らない形式の番号のものは読まず、そのことを返す', () => {
    expect(parseSavedAliases('{"version":2}')).toEqual({
      ok: false,
      error: { kind: 'unsupported-version', version: 2 },
    })
  })
})
