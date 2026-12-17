import { describe, expect, test } from 'vitest'
import {
  MOUSE_ICONS,
  aliasMap,
  displayKey,
  mouseIconChar,
  removeAliasRow,
  setAliasKey,
  setAliasLabel,
  type AliasLabel,
  type AliasRow,
} from '@/domain/key-alias'

const SIDE_FRONT: AliasLabel = { kind: 'icon', icon: 'side-front' }
const PAD: AliasLabel = { kind: 'text', text: 'パッド1' }

describe('マウスのアイコン', () => {
  test('フォントの私用領域の文字を、U+E000 から並びの順に割り当てる', () => {
    expect(mouseIconChar('mouse-left')).toBe('\uE000')
    expect(mouseIconChar('side-front')).toBe('\uE008')
    expect(mouseIconChar('side-lower-front')).toBe('\uE00C')
    expect(MOUSE_ICONS).toHaveLength(13)
  })
})

describe('エイリアスでのキーの表示', () => {
  const aliases = aliasMap([
    { key: 'NPAD1', label: SIDE_FRONT },
    { key: 'CTRL+ALT+x', label: PAD },
  ])

  test('エイリアスがなければ、今までどおり略称で表示する', () => {
    expect(displayKey('NPAD2', aliases)).toEqual({
      modifiers: [],
      label: { kind: 'text', text: 'N2' },
    })
  })

  test('エイリアスを使わないときは、エイリアスのあるキーも略称で表示する', () => {
    expect(displayKey('NPAD1', null)).toEqual({
      modifiers: [],
      label: { kind: 'text', text: 'N1' },
    })
  })

  test('エイリアスのあるキーは、エイリアスで表示する', () => {
    expect(displayKey('NPAD1', aliases)).toEqual({ modifiers: [], label: SIDE_FRONT })
  })

  test('キー本体にエイリアスがあれば、修飾キーを添えたままエイリアスで表示する', () => {
    expect(displayKey('SHIFT+NPAD1', aliases)).toEqual({
      modifiers: ['SHIFT'],
      label: SIDE_FRONT,
    })
  })

  test('修飾キーごとのエイリアスは、修飾キーを添えずにそのエイリアスで表示する', () => {
    expect(displayKey('CTRL+ALT+x', aliases)).toEqual({ modifiers: [], label: PAD })
  })

  test('修飾キーごとのエイリアスは、キー本体の別名としては使わない', () => {
    expect(displayKey('x', aliases).label).toEqual({ kind: 'text', text: 'X' })
    expect(displayKey('SHIFT+CTRL+ALT+x', aliases).label).toEqual({ kind: 'text', text: 'X' })
  })

  test('キーそのもののエイリアスを、キー本体のエイリアスより優先する', () => {
    const both = aliasMap([
      { key: 'NPAD1', label: SIDE_FRONT },
      { key: 'SHIFT+NPAD1', label: PAD },
    ])
    expect(displayKey('SHIFT+NPAD1', both)).toEqual({ modifiers: [], label: PAD })
  })
})

describe('エイリアスの対応表', () => {
  test('キーと表示の両方を入れた行だけを使う', () => {
    const rows: AliasRow[] = [
      { key: 'NPAD1', label: SIDE_FRONT },
      { key: 'NPAD2', label: null },
      { key: null, label: PAD },
    ]
    expect([...aliasMap(rows)]).toEqual([['NPAD1', SIDE_FRONT]])
  })

  test('空の文字のエイリアスは使わない', () => {
    expect(aliasMap([{ key: 'NPAD1', label: { kind: 'text', text: '' } }]).size).toBe(0)
  })
})

describe('エイリアスの行の編集', () => {
  const rows: AliasRow[] = [
    { key: 'NPAD1', label: SIDE_FRONT },
    { key: 'NPAD2', label: null },
  ]

  test('行の数と同じ番号は一番下の空いた行で、キーを入れると行が増える', () => {
    expect(setAliasKey(rows, 2, 'NPAD3')).toEqual({
      rows: [...rows, { key: 'NPAD3', label: null }],
      displaced: null,
    })
  })

  test('表示を先に入れても行が増える', () => {
    expect(setAliasLabel(rows, 2, PAD)).toEqual([...rows, { key: null, label: PAD }])
  })

  test('キーを入れ替える', () => {
    expect(setAliasKey(rows, 1, 'NPAD3')).toEqual({
      rows: [rows[0], { key: 'NPAD3', label: null }],
      displaced: null,
    })
  })

  test('別の行にあるキーを入れると、その行とキーを入れ替えて、入れ替えた行を知らせる', () => {
    // 同じキーが2行にあると表示が決まらないので、1行だけに保つ。断ると、2行のキーを入れ替えたいときに
    // どちらも先に変えられず行き詰まる(D-048)
    expect(setAliasKey(rows, 1, 'NPAD1')).toEqual({
      rows: [
        { key: 'NPAD2', label: SIDE_FRONT },
        { key: 'NPAD1', label: null },
      ],
      displaced: { row: 0, key: 'NPAD1', exchanged: 'NPAD2' },
    })
  })

  test('キーのない行に別の行のキーを入れると、その行からキーを移す', () => {
    expect(setAliasKey(rows, 2, 'NPAD1')).toEqual({
      rows: [{ key: null, label: SIDE_FRONT }, rows[1], { key: 'NPAD1', label: null }],
      displaced: { row: 0, key: 'NPAD1', exchanged: null },
    })
  })

  test('同じ行に同じキーを入れ直すのは、重複とみなさない', () => {
    expect(setAliasKey(rows, 0, 'NPAD1')).toEqual({ rows, displaced: null })
  })

  test('キーも表示も空になった行は消す', () => {
    expect(setAliasKey(rows, 1, null)).toEqual({ rows: [rows[0]], displaced: null })
  })

  test('一番下の空いた行を空にしても、行は増えない', () => {
    expect(setAliasKey(rows, 2, null)).toEqual({ rows, displaced: null })
    expect(setAliasLabel(rows, 2, null)).toEqual(rows)
  })

  test('行を消す', () => {
    expect(removeAliasRow(rows, 0)).toEqual([rows[1]])
  })
})
