import { describe, expect, test } from 'vitest'
import { formatSavedWorkspace, parseSavedWorkspace } from '@/formats/saved-workspace'

const layout = {
  tabs: [
    { id: 't1', name: 'メイン', columns: ['PEARL_A.lice_', 'EMERALD_しばかりき_'] },
    { id: 't2', name: '生産', columns: [] },
  ],
}

describe('ブラウザに記憶する内容', () => {
  test('書いた文字を読むと、元のタブの構成に戻る', () => {
    expect(parseSavedWorkspace(formatSavedWorkspace({ layout }))).toEqual({
      ok: true,
      value: { layout },
    })
  })

  test('JSON として読めない文字は読まない', () => {
    expect(parseSavedWorkspace('{')).toEqual({ ok: false, error: { kind: 'malformed' } })
  })

  test('形が違うものは読まない', () => {
    for (const text of [
      '{}',
      '{"version":1,"tabs":"x"}',
      '{"version":1,"tabs":[{"id":"t1","name":"a","columns":[1]}]}',
    ]) {
      expect({ text, result: parseSavedWorkspace(text) }).toEqual({
        text,
        result: { ok: false, error: { kind: 'malformed' } },
      })
    }
  })

  test('タブが1つもないものは読まない', () => {
    expect(parseSavedWorkspace('{"version":1,"tabs":[]}')).toEqual({
      ok: false,
      error: { kind: 'malformed' },
    })
  })

  test('1つの列が2つのタブに入っているものは読まない', () => {
    const text = JSON.stringify({
      version: 1,
      tabs: [
        { id: 't1', name: 'a', columns: ['x'] },
        { id: 't2', name: 'b', columns: ['x'] },
      ],
    })
    expect(parseSavedWorkspace(text)).toEqual({ ok: false, error: { kind: 'malformed' } })
  })

  test('知らない形式の番号のものは読まず、そのことを返す', () => {
    expect(parseSavedWorkspace('{"version":2}')).toEqual({
      ok: false,
      error: { kind: 'unsupported-version', version: 2 },
    })
  })
})
