import { describe, expect, test } from 'vitest'
import type { ActionId } from '@/domain/actions'
import type { Binding } from '@/domain/keys'
import { planRebase } from '@/domain/rebase'

function bindings(entries: [ActionId, Binding][]): ReadonlyMap<ActionId, Binding> {
  return new Map(entries)
}

// 読み込んだ時点: jump=a、forward=w
const original = bindings([
  ['jump', ['a', null, null]],
  ['moveforward', ['w', null, null]],
])

describe('ディスクの最新の内容に、ツールでの編集を乗せ直す', () => {
  test('ツールだけで変えた機能は、ツールの割り当てを乗せる', () => {
    const edited = bindings([
      ['jump', ['q', null, null]],
      ['moveforward', ['w', null, null]],
    ])
    const plan = planRebase(original, edited, original)
    expect(plan.kept).toEqual(new Map([['jump', ['q', null, null]]]))
    expect(plan.conflicts).toEqual([])
  })

  test('ゲームだけで変えた機能は、乗せるものに入れない(ディスクの内容のまま)', () => {
    const latest = bindings([
      ['jump', ['a', null, null]],
      ['moveforward', ['e', null, null]],
    ])
    const plan = planRebase(original, original, latest)
    expect(plan.kept).toEqual(new Map())
    expect(plan.conflicts).toEqual([])
  })

  test('両方で同じ割り当てに変えた機能は、ぶつかりにしない', () => {
    // 前に書き出した ZIP を展開してから、読み込み直さずに編集を続けたときがこれに当たる
    const changed = bindings([
      ['jump', ['q', null, null]],
      ['moveforward', ['w', null, null]],
    ])
    const plan = planRebase(original, changed, changed)
    expect(plan.kept).toEqual(new Map())
    expect(plan.conflicts).toEqual([])
  })

  test('両方で違う割り当てに変えた機能は、ぶつかりとして両方の割り当てを返し、乗せるものに入れない', () => {
    const edited = bindings([
      ['jump', ['q', null, null]],
      ['moveforward', ['s', null, null]],
    ])
    const latest = bindings([
      ['jump', ['e', null, null]],
      ['moveforward', ['w', null, null]],
    ])
    const plan = planRebase(original, edited, latest)
    expect(plan.kept).toEqual(new Map([['moveforward', ['s', null, null]]]))
    expect(plan.conflicts).toEqual([
      { actionId: 'jump', game: ['e', null, null], tool: ['q', null, null] },
    ])
  })

  test('ツールで行を足した機能の行がゲームのファイルにもできていれば、それはゲームでの変更として比べる', () => {
    // 古い形式のファイルにない機能を、ツールで割り当てた。その後ゲームがログインで既定値の行を足した
    const edited = bindings([...original, ['actionscut2_1', ['1', null, null]]])
    const latest = bindings([...original, ['actionscut2_1', ['F1', null, null]]])
    const plan = planRebase(original, edited, latest)
    expect(plan.conflicts).toEqual([
      { actionId: 'actionscut2_1', game: ['F1', null, null], tool: ['1', null, null] },
    ])
  })

  test('ゲームが空きの行を足しただけなら、ゲームでの変更とはみなさない', () => {
    // 行がない機能は空きと同じ(D-050)
    const edited = bindings([...original, ['actionscut2_1', ['1', null, null]]])
    const latest = bindings([...original, ['actionscut2_1', [null, null, null]]])
    const plan = planRebase(original, edited, latest)
    expect(plan.kept).toEqual(new Map([['actionscut2_1', ['1', null, null]]]))
    expect(plan.conflicts).toEqual([])
  })

  test('ゲームのファイルから行が消えた機能をツールで変えていたら、ゲームで空きにしたものとしてぶつかりにする', () => {
    const edited = bindings([
      ['jump', ['q', null, null]],
      ['moveforward', ['w', null, null]],
    ])
    const latest = bindings([['moveforward', ['w', null, null]]])
    expect(planRebase(original, edited, latest).conflicts).toEqual([
      { actionId: 'jump', game: [null, null, null], tool: ['q', null, null] },
    ])
  })
})
