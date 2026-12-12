import { describe, expect, test } from 'vitest'
import { formatClipboard, parseClipboard } from '@/formats/clipboard'

describe('クリップボードの文字', () => {
  test('セルをタブ、行を改行で区切り、1セルをファイルの表記で書く', () => {
    expect(
      formatClipboard([
        [
          ['4', '5', null],
          [null, null, null],
        ],
        [
          ['SHIFT+=', null, 'MSBTNM'],
          ['a', 'a', 'a'],
        ],
      ]),
    ).toBe('4|5|NONE\tNONE|NONE|NONE\r\nSHIFT+=|NONE|MSBTNM\ta|a|a')
  })

  test('書いた文字を読むと、元のセルに戻る', () => {
    const block = [[['4', '5', null] as const, ['=', null, null] as const]]
    expect(parseClipboard(formatClipboard(block))).toEqual({ ok: true, value: block })
  })

  test('表計算ソフトのように末尾に改行が付いていても読む', () => {
    expect(parseClipboard('a|NONE|NONE\n')).toEqual({ ok: true, value: [[['a', null, null]]] })
  })

  test('セルの形がおかしい文字は読まない', () => {
    for (const text of [
      '',
      'こんにちは',
      'a|b',
      'a|b|c|d',
      'a|NONE|NONE\ta|NONE|NONE\nb|NONE|NONE',
    ]) {
      expect({ text, result: parseClipboard(text) }).toEqual({
        text,
        result: { ok: false, error: { kind: 'malformed' } },
      })
    }
  })

  test('パッドのキーも貼り付けられる', () => {
    expect(parseClipboard('JS1_BTN9|JS1_RIGHT2|NONE')).toEqual({
      ok: true,
      value: [[['JS1_BTN9', 'JS1_RIGHT2', null]]],
    })
  })

  test('ゲームの表記にないキーがあれば読まず、そのキーを知らせる', () => {
    expect(parseClipboard('a|ESC|NONE')).toEqual({
      ok: false,
      error: { kind: 'unknown-key', key: 'ESC' },
    })
  })
})
