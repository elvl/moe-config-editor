import { describe, expect, test } from 'vitest'
import { BLANK_SANDBOX_CHARACTER, type SandboxCharacter } from '@/domain/sandbox'
import { formatSavedWorkspace, parseSavedWorkspace } from '@/formats/saved-workspace'

const layout = {
  tabs: [
    { id: 't1', name: 'メイン', columns: ['PEARL_A.lice_', 'EMERALD_しばかりき_'] },
    { id: 't2', name: '生産', columns: [] },
  ],
  sandbox: ['sandbox/1', 'sandbox/2', 'sandbox/3'],
}

const template: SandboxCharacter = {
  name: 'テンプレ',
  bindings: new Map([
    ['jump', ['SPACE', 'SHIFT+a', null]],
    ['moveforward', ['w', null, null]],
  ]),
}

function sandboxCharacters(entries: [string, SandboxCharacter][]) {
  return new Map(entries)
}

describe('ブラウザに記憶する内容', () => {
  test('書いた文字を読むと、元のタブの構成と、空でない架空のキャラに戻る', () => {
    const characters = sandboxCharacters([
      ['sandbox/1', template],
      ['sandbox/2', BLANK_SANDBOX_CHARACTER],
    ])
    expect(parseSavedWorkspace(formatSavedWorkspace(layout, characters))).toEqual({
      ok: true,
      value: {
        tabs: layout.tabs,
        // 空の列は、並びの中の列としてだけ残し、中身は記憶しない(D-025)
        sandbox: {
          columns: layout.sandbox,
          characters: sandboxCharacters([['sandbox/1', template]]),
        },
      },
    })
  })

  test('パッドのキーを含む架空のキャラも読み戻せる', () => {
    const pad: SandboxCharacter = {
      name: 'パッド',
      bindings: new Map([['moveforward', ['JS1_UP', 'JS1_BTN9', 'w']]]),
    }
    const characters = sandboxCharacters([['sandbox/1', pad]])
    const parsed = parseSavedWorkspace(formatSavedWorkspace(layout, characters))
    expect(parsed.ok && parsed.value.sandbox?.characters).toEqual(characters)
  })

  test('前の形式(version 1)は、サンドボックスを記憶していないものとして読む', () => {
    const text = JSON.stringify({ version: 1, tabs: layout.tabs })
    expect(parseSavedWorkspace(text)).toEqual({
      ok: true,
      value: { tabs: layout.tabs, sandbox: null },
    })
  })

  test('この版のツールが知らない機能の割り当ては、読み飛ばす', () => {
    const text = JSON.stringify({
      version: 2,
      tabs: layout.tabs,
      sandbox: {
        columns: ['sandbox/1'],
        characters: [
          { id: 'sandbox/1', name: '', bindings: { unknown_action: ['a', null, null] } },
        ],
      },
    })
    const parsed = parseSavedWorkspace(text)
    expect(parsed.ok && parsed.value.sandbox?.characters.get('sandbox/1')?.bindings.size).toBe(0)
  })

  test('JSON として読めない文字は読まない', () => {
    expect(parseSavedWorkspace('{')).toEqual({ ok: false, error: { kind: 'malformed' } })
  })

  test('形が違うもの、ゲームに書けないキー、並びにない架空のキャラは読まない', () => {
    const sandboxOf = (sandbox: unknown) =>
      JSON.stringify({ version: 2, tabs: layout.tabs, sandbox })
    for (const text of [
      '{}',
      '{"version":2,"tabs":"x"}',
      '{"version":2,"tabs":[{"id":"t1","name":"a","columns":[1]}],"sandbox":{"columns":[],"characters":[]}}',
      sandboxOf({
        columns: ['sandbox/1'],
        characters: [{ id: 'sandbox/1', name: '', bindings: { jump: ['ESC', null, null] } }],
      }),
      sandboxOf({
        columns: ['sandbox/1'],
        characters: [{ id: 'sandbox/2', name: 'a', bindings: {} }],
      }),
      sandboxOf({ columns: ['PEARL_A.lice_'], characters: [] }),
    ]) {
      expect({ text, result: parseSavedWorkspace(text) }).toEqual({
        text,
        result: { ok: false, error: { kind: 'malformed' } },
      })
    }
  })

  test('タブが1つもないものは読まない', () => {
    expect(
      parseSavedWorkspace('{"version":2,"tabs":[],"sandbox":{"columns":[],"characters":[]}}'),
    ).toEqual({ ok: false, error: { kind: 'malformed' } })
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
    expect(parseSavedWorkspace('{"version":3}')).toEqual({
      ok: false,
      error: { kind: 'unsupported-version', version: 3 },
    })
  })
})
