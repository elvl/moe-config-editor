import { describe, expect, test } from 'vitest'
import { describeKey } from '@/domain/keys'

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
