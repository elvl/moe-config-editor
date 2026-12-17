import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, test } from 'vitest'
import type { AliasLabel } from '@/domain/key-alias'
import { formatSavedAliases, parseSavedAliases } from '@/formats/saved-aliases'
import { createMemoryPreferenceStorage } from '@/io/memory-preference-storage'
import { useAliasesStore } from '@/stores/aliases'
import { useStatusLogStore } from '@/stores/status-log'
import { TEXT } from '@/text/text'

const SIDE_FRONT: AliasLabel = { kind: 'icon', icon: 'side-front' }

describe('キーのエイリアス', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test('エイリアスの表示は、オンにしている間だけ使う', () => {
    const aliases = useAliasesStore()
    aliases.setKey(0, 'NPAD1')
    aliases.setLabel(0, SIDE_FRONT)
    expect(aliases.shown).toBeNull()
    aliases.show(true)
    expect(aliases.shown?.get('NPAD1')).toEqual(SIDE_FRONT)
    // 選んでいるほうをもう一度選んでも変わらない
    aliases.show(true)
    expect(aliases.enabled).toBe(true)
    aliases.show(false)
    expect(aliases.shown).toBeNull()
  })

  test('別の行にあるキーを入れると、その行と入れ替え、何行目と入れ替えたかをステータスログで知らせる', () => {
    const aliases = useAliasesStore()
    aliases.setKey(0, 'NPAD1')
    aliases.setKey(1, 'NPAD2')
    aliases.setKey(1, 'NPAD1')
    expect(aliases.rows.map(({ key }) => key)).toEqual(['NPAD2', 'NPAD1'])
    expect(useStatusLogStore().entries.at(-1)).toMatchObject({
      level: 'info',
      message: TEXT.statusLog.aliasSwapped('NPAD1', 1, 'NPAD2'),
    })
  })

  test('記憶していたエイリアスを読み、変えるたびに記憶し直す', () => {
    const storage = createMemoryPreferenceStorage(
      formatSavedAliases({ enabled: true, rows: [{ key: 'NPAD1', label: SIDE_FRONT }] }),
    )
    const aliases = useAliasesStore()
    aliases.connectStorage(storage)
    expect(aliases.shown?.get('NPAD1')).toEqual(SIDE_FRONT)
    aliases.removeRow(0)
    aliases.show(false)
    expect(parseSavedAliases(storage.saved() ?? '')).toEqual({
      ok: true,
      value: { enabled: false, rows: [] },
    })
  })

  test('記憶していたものが壊れていたら、空のまま始めて知らせる', () => {
    const aliases = useAliasesStore()
    aliases.connectStorage(createMemoryPreferenceStorage('{'))
    expect(aliases.rows).toEqual([])
    expect(useStatusLogStore().entries.at(-1)?.message).toBe(TEXT.statusLog.savedAliasesMalformed)
  })

  test('エイリアスのタブを開いて閉じる。開いているときに開いても、開いたまま', () => {
    const aliases = useAliasesStore()
    expect(aliases.view).toBe('grid')
    aliases.openEditor()
    aliases.openEditor()
    expect(aliases.view).toBe('aliases')
    aliases.closeEditor()
    expect(aliases.view).toBe('grid')
  })
})
