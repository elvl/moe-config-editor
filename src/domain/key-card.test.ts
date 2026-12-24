import { describe, expect, test } from 'vitest'
import type { ActionId } from '@/domain/actions'
import { cardRows, type CardCategory } from '@/domain/key-card'
import type { Binding } from '@/domain/keys'

const skipping: CardCategory = {
  name: '移動',
  empty: 'skip',
  items: [{ action: 'moveforward' }, { action: 'moveback' }, { action: 'jump', label: '跳ぶ' }],
}
const showing: CardCategory = { ...skipping, name: 'Menu', empty: 'show' }

function bindings(entries: [ActionId, Binding][]) {
  return new Map(entries)
}

describe('カードに出すキー', () => {
  test('カテゴリの表の順に、名前を添えて並べる', () => {
    const rows = cardRows(
      bindings([
        ['jump', ['SPACE', null, null]],
        ['moveforward', ['w', null, null]],
      ]),
      [skipping],
    )
    expect(rows).toEqual([
      {
        name: '移動',
        keys: [
          { action: 'moveforward', label: null, key: 'w' },
          { action: 'jump', label: '跳ぶ', key: 'SPACE' },
        ],
      },
    ])
  })

  test('2つ以上のキーがあれば、一番左のキーだけを出す。空いている枠は飛ばして数える', () => {
    const rows = cardRows(
      bindings([
        ['moveforward', ['w', 'UP', null]],
        ['moveback', [null, 'DOWN', 's']],
      ]),
      [skipping],
    )
    expect(rows[0]?.keys.map(({ key }) => key)).toEqual(['w', 'DOWN'])
  })

  test('空きを見せるカテゴリでは、キーのない機能も空きの枠として残す', () => {
    const rows = cardRows(bindings([['moveback', ['s', null, null]]]), [showing])
    expect(rows[0]?.keys.map(({ key }) => key)).toEqual([null, 's', null])
  })

  test('キーが1つもないカテゴリは、空きを見せるカテゴリでも行ごと出さない', () => {
    expect(cardRows(bindings([['moveback', [null, null, null]]]), [skipping, showing])).toEqual([])
  })

  test('既定の表では、メニューとショートカットは10枠を番号の順に出す', () => {
    const rows = cardRows(
      bindings([
        ['macroscut2', ['a', null, null]],
        ['actionscut10', ['b', null, null]],
        ['actionscut2_1', ['c', null, null]],
      ]),
    )
    expect(rows.map(({ name }) => name)).toEqual(['Menu', 'Shortcut 1', 'Shortcut 2'])
    expect(rows.map(({ keys }) => keys.map(({ key }) => key).indexOf('b'))).toEqual([-1, 9, -1])
    for (const { keys } of rows) expect(keys).toHaveLength(10)
  })
})
