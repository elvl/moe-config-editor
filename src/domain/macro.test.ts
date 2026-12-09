import { describe, expect, test } from 'vitest'
import { macroTokens } from '@/domain/macro'

describe('マクロの1行の色分け', () => {
  test('先頭の / で始まる語をコマンド、[ ] で囲んだところを引数に分ける', () => {
    expect(macroTokens('/cmd [ソニック アロー]')).toEqual([
      { kind: 'command', text: '/cmd' },
      { kind: 'text', text: ' ' },
      { kind: 'argument', text: '[ソニック アロー]' },
    ])
  })

  test('引数がいくつあっても、そのほかの文字はそのまま残す', () => {
    expect(macroTokens('/equipitem [*弓*] and [盾]')).toEqual([
      { kind: 'command', text: '/equipitem' },
      { kind: 'text', text: ' ' },
      { kind: 'argument', text: '[*弓*]' },
      { kind: 'text', text: ' and ' },
      { kind: 'argument', text: '[盾]' },
    ])
  })

  test('/ で始まらない行と、閉じていない [ は、ただの文字にする', () => {
    expect(macroTokens('こんにちは [途中')).toEqual([{ kind: 'text', text: 'こんにちは [途中' }])
  })

  test('分けた文字をつなぐと、元の行に戻る', () => {
    const line = '/autobattle on'
    expect(
      macroTokens(line)
        .map(({ text }) => text)
        .join(''),
    ).toBe(line)
  })
})
