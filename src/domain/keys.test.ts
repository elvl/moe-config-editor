import { describe, expect, test } from 'vitest'
import {
  assignedSlots,
  describeKey,
  duplicateKeys,
  firstEmptySlot,
  sameBinding,
  withSlot,
} from '@/domain/keys'

describe('キーの表示', () => {
  test('英字は大文字で表示する', () => {
    expect(describeKey('a')).toEqual({ modifiers: [], label: 'A' })
  })

  test('矢印は記号で短く表示する', () => {
    expect(['UP', 'DOWN', 'LEFT', 'RIGHT'].map((key) => describeKey(key).label)).toEqual([
      '↑',
      '↓',
      '←',
      '→',
    ])
  })

  test('名前の長いキーは短くする', () => {
    expect(describeKey('NPADADD').label).toBe('N+')
    expect(describeKey('NPAD7').label).toBe('N7')
    expect(describeKey('MSBTNS1').label).toBe('M戻')
    expect(describeKey('NOCONVERT').label).toBe('無変換')
  })

  test('日本語キーボードの記号のキーは、記号で表示する', () => {
    // PREVTRACK は前の曲ではなく、日本語キーボードの ^ キー(docs/file-formats.md)
    expect(['PREVTRACK', 'AT', 'COLON', 'YEN'].map((key) => describeKey(key).label)).toEqual([
      '^',
      '@',
      ':',
      '¥',
    ])
  })

  test('修飾キーを、キー本体と分けて SHIFT、CTRL、ALT の順に返す', () => {
    expect(describeKey('SHIFT+CTRL+ALT+a')).toEqual({
      modifiers: ['SHIFT', 'CTRL', 'ALT'],
      label: 'A',
    })
    expect(describeKey('CTRL+MSBTNS1')).toEqual({ modifiers: ['CTRL'], label: 'M戻' })
  })

  test('記号のキーは、そのまま表示する', () => {
    expect(describeKey('SHIFT+,')).toEqual({ modifiers: ['SHIFT'], label: ',' })
    expect(describeKey('=').label).toBe('=')
    expect(describeKey('\\').label).toBe('\\')
  })

  test('表にないキーは、ファイルの表記のまま表示する', () => {
    expect(describeKey('x80').label).toBe('x80')
    expect(describeKey('OEM102').label).toBe('OEM102')
  })
})

describe('枠の割り当て', () => {
  test('空きを除いたキーを、枠の番号と一緒にファイルの順で返す', () => {
    expect(assignedSlots([null, 'RIGHT', 'DOWN'])).toEqual([
      { slot: 1, key: 'RIGHT' },
      { slot: 2, key: 'DOWN' },
    ])
  })

  test('空いている枠のうち、最初のものを返す', () => {
    expect(firstEmptySlot(['a', null, null])).toBe(1)
    expect(firstEmptySlot([null, 'b', null])).toBe(0)
  })

  test('3つとも埋まっていれば、空いている枠はない', () => {
    expect(firstEmptySlot(['a', 'b', 'c'])).toBeNull()
  })

  test('1つの枠だけを書き換えた割り当てを返し、元の割り当ては変えない', () => {
    const binding = ['a', 'b', null] as const
    expect(withSlot(binding, 1, 'SHIFT+c')).toEqual(['a', 'SHIFT+c', null])
    expect(binding).toEqual(['a', 'b', null])
  })

  test('null を入れると、その枠を空きにする', () => {
    expect(withSlot(['a', 'b', null], 0, null)).toEqual([null, 'b', null])
  })

  test('3つの枠がすべて同じなら、同じ割り当てとみなす', () => {
    expect(sameBinding(['a', null, 'a'], ['a', null, 'a'])).toBe(true)
    expect(sameBinding(['a', null, null], [null, 'a', null])).toBe(false)
  })
})

describe('重複キー', () => {
  test('2つ以上の機能に割り当てたキーを返す', () => {
    expect(
      duplicateKeys([
        ['a', 'b', null],
        [null, 'a', null],
        ['c', null, null],
      ]),
    ).toEqual(new Set(['a']))
  })

  test('同じ機能の2つの枠に同じキーがあるだけなら、重複としない', () => {
    expect(duplicateKeys([['DOWN', 'DOWN', null]])).toEqual(new Set())
  })

  test('修飾キーが違えば、別のキーとみなす', () => {
    expect(
      duplicateKeys([
        ['a', null, null],
        ['SHIFT+a', null, null],
      ]),
    ).toEqual(new Set())
  })
})
