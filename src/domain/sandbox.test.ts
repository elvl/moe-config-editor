import { describe, expect, test } from 'vitest'
import {
  BLANK_SANDBOX_CHARACTER,
  isBlankSandboxCharacter,
  isSandboxColumn,
  sandboxColumnId,
  withSandboxBinding,
} from '@/domain/sandbox'

describe('サンドボックスの架空のキャラ', () => {
  test('列の ID は sandbox/ で始まり、実在のキャラのフォルダ名と見分けられる', () => {
    expect(sandboxColumnId('abc')).toBe('sandbox/abc')
    expect(isSandboxColumn('sandbox/abc')).toBe(true)
    expect(isSandboxColumn('PEARL_L.lewellyn_')).toBe(false)
  })

  test('名前もキーもなければ空。名前かキーのどれかがあれば、記憶すべきデータ', () => {
    expect(isBlankSandboxCharacter(BLANK_SANDBOX_CHARACTER)).toBe(true)
    expect(isBlankSandboxCharacter({ name: 'テンプレ', bindings: new Map() })).toBe(false)
    expect(
      isBlankSandboxCharacter({ name: '', bindings: new Map([['jump', ['a', null, null]]]) }),
    ).toBe(false)
    // 全部の枠が空きの機能だけなら、空
    expect(
      isBlankSandboxCharacter({ name: '', bindings: new Map([['jump', [null, null, null]]]) }),
    ).toBe(true)
  })

  test('割り当てを書き換える。変わらなければ同じものを返す', () => {
    const edited = withSandboxBinding(BLANK_SANDBOX_CHARACTER, 'jump', ['a', null, null])
    expect(edited.bindings.get('jump')).toEqual(['a', null, null])
    expect(withSandboxBinding(edited, 'jump', ['a', null, null])).toBe(edited)
    // 行のない機能は空きと同じなので、空きを書いても変わらない
    expect(withSandboxBinding(BLANK_SANDBOX_CHARACTER, 'jump', [null, null, null])).toBe(
      BLANK_SANDBOX_CHARACTER,
    )
  })
})
