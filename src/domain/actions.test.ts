import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { ACTIONS, actionLabel, isActionId } from '@/domain/actions'

// 今の形式のファイルに書かれている機能IDを、ファイル上の順に取り出す
function actionIdsInFile(folderName: string): string[] {
  const path = join(process.cwd(), 'fixtures/userdata', folderName, 'keyconfig.ini')
  return readFileSync(path, 'latin1')
    .split('\r\n')
    .slice(1)
    .filter((line) => line !== '')
    .map((line) => line.slice(0, line.indexOf('=')))
}

describe('機能の定義表', () => {
  test('機能IDに重複がない', () => {
    const ids = ACTIONS.map((action) => action.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('今の形式のファイルにある機能を、過不足なく含む', () => {
    const inFile = actionIdsInFile('PEARL_L.lewellyn_')
    expect(ACTIONS.map((action) => action.id).toSorted()).toEqual(inFile.toSorted())
  })

  test('fixtures の今の形式のファイルは、どれも同じ機能の集合を持つ', () => {
    const folders = readdirSync(join(process.cwd(), 'fixtures/userdata')).filter(
      (name) => name !== 'EMERALD_Z.eephyr_',
    )
    const expected = ACTIONS.map((action) => action.id).toSorted()
    for (const folder of folders) {
      // 失敗したときに、どのフォルダかが分かるように組で比べる
      expect({ folder, ids: actionIdsInFile(folder).toSorted() }).toEqual({ folder, ids: expected })
    }
  })

  test('ゲーム内の画面と同じく、前進から始まりリズムゲームのキーで終わる', () => {
    expect(ACTIONS[0]).toEqual({ id: 'moveforward', label: '前進' })
    expect(ACTIONS.at(-1)?.id).toBe('music4')
  })

  test('表にある機能IDだけを機能IDとみなす', () => {
    expect(isActionId('targetaction')).toBe(true)
    expect(isActionId('chatchannel_say')).toBe(false)
  })

  test('機能IDから、ゲーム内の表示名を引ける', () => {
    expect(actionLabel('scpage2')).toBe('ショートカット1 ページ 2')
  })
})
