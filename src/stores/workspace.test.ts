import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, test } from 'vitest'
import { ACTIONS, type ActionId } from '@/domain/actions'
import { cellRange } from '@/domain/grid'
import { createMemoryPreferenceStorage } from '@/io/memory-preference-storage'
import { createMemoryUserdataSource, type MemoryUserdata } from '@/io/memory-userdata-source'
import { useStatusLogStore } from '@/stores/status-log'
import { useWorkspaceStore } from '@/stores/workspace'

const fixturesRoot = join(process.cwd(), 'fixtures/userdata')

function fixtures(): Record<string, Uint8Array> {
  return Object.fromEntries(
    readdirSync(fixturesRoot).map((folder) => [
      folder,
      new Uint8Array(readFileSync(join(fixturesRoot, folder, 'keyconfig.ini'))),
    ]),
  )
}

const brokenKeyconfig = Uint8Array.from('not a keyconfig', (char) => char.charCodeAt(0))

async function loaded(folders: MemoryUserdata) {
  const store = useWorkspaceStore()
  await store.load(createMemoryUserdataSource(folders))
  if (store.loadState.kind !== 'loaded')
    throw new Error(`読み込めていない: ${store.loadState.kind}`)
  return store
}

describe('userdata の読み込み', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test('読み込む前は空の状態', () => {
    expect(useWorkspaceStore().loadState).toEqual({ kind: 'empty' })
  })

  test('全サーバーのキャラを、サーバー D、P、E の順、その中は名前順に並べる', async () => {
    const store = await loaded(fixtures())
    expect(store.columns.map(({ character }) => character.folderName)).toEqual([
      'DIAMOND_Q.uaternion_',
      'PEARL_L.ateefah_',
      'PEARL_L.lewellyn_',
      'PEARL_とりこぼし_',
      'PEARL_ぱんだおきば_',
      'PEARL_やられやく_',
      'EMERALD_A.khtar_',
      'EMERALD_elA.nV.ital_',
      'EMERALD_loveless_',
      'EMERALD_N.ur_',
      'EMERALD_quicK.hacK._',
      'EMERALD_Z.eephyr_',
      'EMERALD_しばかりき_',
      'EMERALD_つりモニー_',
    ])
  })

  test('命名規則に合わないフォルダはキャラとして扱わない', async () => {
    const store = await loaded({
      ...fixtures(),
      gone: null,
      window_setting: brokenKeyconfig,
      backup: null,
    })
    expect(store.columns).toHaveLength(14)
  })

  test('解析できないファイルがあっても、他のキャラは読み込み、そのキャラだけをエラーにする', async () => {
    const store = await loaded({
      'PEARL_L.lewellyn_': fixtures()['PEARL_L.lewellyn_'] ?? null,
      'PEARL_B.roken_': brokenKeyconfig,
      'PEARL_M.issing_': null,
    })
    expect(
      store.columns.map((column) => [
        column.character.name,
        column.kind === 'ok' ? 'ok' : column.error.kind,
      ]),
    ).toEqual([
      ['Broken', 'missing-header'],
      ['Llewellyn', 'ok'],
      ['Missing', 'missing'],
    ])
  })

  test('各列は、機能ごとに割り当てたキーを持つ', async () => {
    const store = await loaded(fixtures())
    const llewellyn = store.columns.find(({ character }) => character.name === 'Llewellyn')
    expect(llewellyn?.kind === 'ok' && llewellyn.bindings.get('targetaction')).toEqual([
      '4',
      '5',
      null,
    ])
  })

  test('フォルダではないものが落とされたら、読み込まずに断る', async () => {
    const store = useWorkspaceStore()
    await store.loadDropped(null)
    expect(store.loadState).toEqual({ kind: 'rejected', reason: 'not-a-folder' })
  })
})

describe('枠の編集', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  function okColumn(store: ReturnType<typeof useWorkspaceStore>, name: string) {
    const column = store.columns.find(({ character }) => character.name === name)
    if (column?.kind !== 'ok') throw new Error(`読み込めていない: ${name}`)
    return column
  }

  test('枠にキーを割り当てると、その列の割り当てが変わる', async () => {
    const store = await loaded(fixtures())
    store.assignSlot({ folderName: 'PEARL_L.lewellyn_', actionId: 'targetaction', slot: 2 }, 'a')
    expect(okColumn(store, 'Llewellyn').bindings.get('targetaction')).toEqual(['4', '5', 'a'])
  })

  test('null を割り当てると、その枠を空きにする', async () => {
    const store = await loaded(fixtures())
    store.assignSlot({ folderName: 'PEARL_L.lewellyn_', actionId: 'targetaction', slot: 0 }, null)
    expect(okColumn(store, 'Llewellyn').bindings.get('targetaction')).toEqual([null, '5', null])
  })

  test('読み込んだときと割り当てが違う機能だけを、変更済みとする', async () => {
    const store = await loaded(fixtures())
    expect(okColumn(store, 'Llewellyn').changedActions).toEqual(new Set())
    store.assignSlot({ folderName: 'PEARL_L.lewellyn_', actionId: 'targetaction', slot: 2 }, 'a')
    expect(okColumn(store, 'Llewellyn').changedActions).toEqual(new Set(['targetaction']))
    expect(okColumn(store, 'Quaternion').changedActions).toEqual(new Set())
  })

  test('割り当てを元に戻すと、変更済みではなくなる', async () => {
    const store = await loaded(fixtures())
    const address = { folderName: 'PEARL_L.lewellyn_', actionId: 'targetaction', slot: 2 } as const
    store.assignSlot(address, 'a')
    store.assignSlot(address, null)
    expect(okColumn(store, 'Llewellyn').changedActions).toEqual(new Set())
  })

  test('ファイルに行がない機能にキーを割り当てると、その機能の割り当てが現れ、変更済みになる', async () => {
    const store = await loaded(fixtures())
    // Zeephyr は古い形式で、ショートカット2 の行がない
    store.assignSlot({ folderName: 'EMERALD_Z.eephyr_', actionId: 'actionscut2_1', slot: 0 }, 'q')
    const zeephyr = okColumn(store, 'Zeephyr')
    expect(zeephyr.bindings.get('actionscut2_1')).toEqual(['q', null, null])
    expect(zeephyr.changedActions).toEqual(new Set(['actionscut2_1']))
  })

  test('読み込めなかったキャラの枠を書き換えようとするのはバグなので、例外にする', async () => {
    const store = await loaded({ 'PEARL_B.roken_': brokenKeyconfig })
    expect(() => {
      store.assignSlot({ folderName: 'PEARL_B.roken_', actionId: 'jump', slot: 0 }, 'a')
    }).toThrow()
  })
})

describe('書き出し', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  const exportedAt = new Date(2026, 11, 9, 15, 30, 5)

  test('割り当てを変えたキャラだけを、変更したキャラとする', async () => {
    const store = await loaded(fixtures())
    expect(store.changedCharacters).toEqual([])
    store.assignSlot({ folderName: 'PEARL_L.lewellyn_', actionId: 'targetaction', slot: 2 }, 'a')
    expect(store.changedCharacters.map(({ name }) => name)).toEqual(['Llewellyn'])
  })

  test('変更したキャラの keyconfig.ini だけを入れ、変えていない行は元のバイト列のまま', async () => {
    const original = fixtures()['PEARL_L.lewellyn_'] ?? new Uint8Array()
    const store = await loaded(fixtures())
    store.assignSlot({ folderName: 'PEARL_L.lewellyn_', actionId: 'targetaction', slot: 2 }, 'a')
    const { fileName, bytes } = store.buildExport({ includeBackup: false, exportedAt })
    expect(fileName).toBe('moe-keyconfig-20261209-153005.zip')
    const entries = unzipSync(bytes)
    expect(Object.keys(entries)).toEqual(['PEARL_L.lewellyn_/keyconfig.ini'])
    const text = (data: Uint8Array | undefined) => String.fromCharCode(...(data ?? []))
    expect(text(entries['PEARL_L.lewellyn_/keyconfig.ini'])).toBe(
      text(original).replace('\r\ntargetaction=4|5|NONE\r\n', '\r\ntargetaction=4|5|a\r\n'),
    )
  })

  test('バックアップを入れるなら、読み込んだときのファイルをそのまま入れる', async () => {
    const original = fixtures()['PEARL_L.lewellyn_']
    const store = await loaded(fixtures())
    store.assignSlot({ folderName: 'PEARL_L.lewellyn_', actionId: 'targetaction', slot: 2 }, 'a')
    const entries = unzipSync(store.buildExport({ includeBackup: true, exportedAt }).bytes)
    expect(entries['backup/20261209-153005/PEARL_L.lewellyn_/keyconfig.ini']).toEqual(original)
  })

  test('書き出しても、変更したキャラは変更済みのまま残す', async () => {
    // 展開したかどうかはツールから分からない。展開した後に userdata を落とし直せば最新になる(D-020)
    const store = await loaded(fixtures())
    store.assignSlot({ folderName: 'PEARL_L.lewellyn_', actionId: 'targetaction', slot: 2 }, 'a')
    store.buildExport({ includeBackup: true, exportedAt })
    expect(store.changedCharacters.map(({ name }) => name)).toEqual(['Llewellyn'])
  })
})

describe('範囲の書き換えと undo/redo', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  function bindingOf(
    store: ReturnType<typeof useWorkspaceStore>,
    name: string,
    actionId: ActionId,
  ) {
    const column = store.columns.find(({ character }) => character.name === name)
    return column?.kind === 'ok' ? column.bindings.get(actionId) : undefined
  }

  const llewellyn = 'PEARL_L.lewellyn_'
  const quaternion = 'DIAMOND_Q.uaternion_'

  test('複数のセルを、1回の操作で書き換える', async () => {
    const store = await loaded(fixtures())
    store.setBindings([
      { folderName: llewellyn, actionId: 'jump', binding: ['a', null, null] },
      { folderName: quaternion, actionId: 'jump', binding: ['b', null, null] },
    ])
    expect(bindingOf(store, 'Llewellyn', 'jump')).toEqual(['a', null, null])
    expect(bindingOf(store, 'Quaternion', 'jump')).toEqual(['b', null, null])
  })

  test('読み込めなかったキャラのセルは、書き換えずに飛ばす', async () => {
    const store = await loaded({ ...fixtures(), 'PEARL_B.roken_': brokenKeyconfig })
    store.setBindings([
      { folderName: 'PEARL_B.roken_', actionId: 'jump', binding: ['a', null, null] },
      { folderName: llewellyn, actionId: 'jump', binding: ['a', null, null] },
    ])
    expect(bindingOf(store, 'Llewellyn', 'jump')).toEqual(['a', null, null])
  })

  test('undo で1回の操作をまとめて戻し、redo でやり直す', async () => {
    const store = await loaded(fixtures())
    const before = bindingOf(store, 'Llewellyn', 'jump')
    store.setBindings([
      { folderName: llewellyn, actionId: 'jump', binding: ['a', null, null] },
      { folderName: quaternion, actionId: 'jump', binding: ['b', null, null] },
    ])
    store.undo()
    expect(bindingOf(store, 'Llewellyn', 'jump')).toEqual(before)
    expect(store.changedCharacters).toEqual([])
    expect(store.canUndo).toBe(false)
    store.redo()
    expect(bindingOf(store, 'Quaternion', 'jump')).toEqual(['b', null, null])
    expect(store.canRedo).toBe(false)
  })

  test('1つの枠への入力も、1回の操作として戻せる', async () => {
    const store = await loaded(fixtures())
    store.assignSlot({ folderName: llewellyn, actionId: 'targetaction', slot: 0 }, 'a')
    store.assignSlot({ folderName: llewellyn, actionId: 'targetaction', slot: 1 }, 'b')
    store.undo()
    expect(bindingOf(store, 'Llewellyn', 'targetaction')).toEqual(['a', '5', null])
  })

  test('割り当てが変わらない操作は、履歴に積まない', async () => {
    const store = await loaded(fixtures())
    store.assignSlot({ folderName: llewellyn, actionId: 'targetaction', slot: 0 }, '4')
    expect(store.canUndo).toBe(false)
  })

  test('undo の後に新しい操作をすると、redo できなくなる', async () => {
    const store = await loaded(fixtures())
    store.assignSlot({ folderName: llewellyn, actionId: 'targetaction', slot: 0 }, 'a')
    store.undo()
    store.assignSlot({ folderName: llewellyn, actionId: 'targetaction', slot: 0 }, 'b')
    expect(store.canRedo).toBe(false)
  })

  test('読み込み直すと、履歴は消える', async () => {
    const store = await loaded(fixtures())
    store.assignSlot({ folderName: llewellyn, actionId: 'targetaction', slot: 0 }, 'a')
    await store.load(createMemoryUserdataSource(fixtures()))
    expect(store.canUndo).toBe(false)
  })
})

describe('表の範囲のコピー、貼り付け、クリア', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  // 列は既定の並び順の番号。Quaternion が 0、Llewellyn が 2
  const row = (actionId: ActionId) => ACTIONS.findIndex(({ id }) => id === actionId)
  const at = (column: number, actionId: ActionId) => ({ column, row: row(actionId) })
  const one = (column: number, actionId: ActionId) =>
    cellRange(at(column, actionId), at(column, actionId))

  function bindingOf(
    store: ReturnType<typeof useWorkspaceStore>,
    column: number,
    actionId: ActionId,
  ) {
    const target = store.columns[column]
    return target?.kind === 'ok' ? target.bindings.get(actionId) : undefined
  }

  test('範囲を、ファイルの表記のタブ区切りの文字にする', async () => {
    const store = await loaded(fixtures())
    // Llewellyn の targetaction=4|5|NONE
    expect(store.copyRange(cellRange(at(2, 'targetaction'), at(3, 'targetaction')))).toMatch(
      /^4\|5\|NONE\t[^\t]+$/,
    )
  })

  test('1つのセルをコピーして、複数のセルに貼る', async () => {
    const store = await loaded(fixtures())
    const text = store.copyRange(one(2, 'targetaction'))
    const result = store.pasteRange(cellRange(at(0, 'jump'), at(1, 'jump')), text)
    expect(result).toEqual({ ok: true, value: undefined })
    expect(bindingOf(store, 0, 'jump')).toEqual(['4', '5', null])
    expect(bindingOf(store, 1, 'jump')).toEqual(['4', '5', null])
    store.undo()
    expect(store.changedCharacters).toEqual([])
  })

  test('貼れない文字なら、何も変えずに理由を返す', async () => {
    const store = await loaded(fixtures())
    expect(store.pasteRange(one(0, 'jump'), 'a|ESC|NONE')).toEqual({
      ok: false,
      error: { kind: 'unknown-key', key: 'ESC' },
    })
    expect(store.canUndo).toBe(false)
  })

  test('範囲をクリアすると、3つの枠を空きにする', async () => {
    const store = await loaded(fixtures())
    store.clearRange(one(2, 'targetaction'))
    expect(bindingOf(store, 2, 'targetaction')).toEqual([null, null, null])
  })
})

describe('タブと、タブの構成の記憶', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  function savedText(tabs: { id: string; name: string; columns: string[] }[]) {
    return JSON.stringify({ version: 1, tabs })
  }

  function folderNames(store: ReturnType<typeof useWorkspaceStore>) {
    return store.columns.map(({ character }) => character.folderName)
  }

  function messages() {
    return useStatusLogStore().entries.map(({ level, message }) => ({ level, message }))
  }

  async function loadedWith(storage: ReturnType<typeof createMemoryPreferenceStorage>) {
    useWorkspaceStore().connectStorage(storage)
    return loaded(fixtures())
  }

  test('初めて読み込んだときは、すべて既知のキャラとして既定の順に1つのタブへ並べ、その構成を記憶する', async () => {
    const storage = createMemoryPreferenceStorage()
    const store = await loadedWith(storage)
    expect(store.tabs).toHaveLength(1)
    expect(folderNames(store)).toHaveLength(14)
    expect(folderNames(store)[0]).toBe('DIAMOND_Q.uaternion_')
    expect(store.newColumns.size).toBe(0)
    expect(messages()).toEqual([{ level: 'info', message: '14 キャラを読み込みました' }])
    expect(JSON.parse(storage.saved() ?? 'null')).toMatchObject({
      version: 1,
      tabs: [{ columns: folderNames(store) }],
    })
  })

  test('記憶していた並びになかったキャラは、最初のタブの先頭に既定の順で加え、新しいキャラとして示す', async () => {
    const storage = createMemoryPreferenceStorage(
      savedText([
        { id: 't1', name: 'メイン', columns: ['EMERALD_N.ur_', 'PEARL_L.ateefah_'] },
        { id: 't2', name: 'サブ', columns: [] },
      ]),
    )
    const store = await loadedWith(storage)
    const shown = folderNames(store)
    expect(shown).toHaveLength(14)
    expect(shown.slice(-2)).toEqual(['EMERALD_N.ur_', 'PEARL_L.ateefah_'])
    expect(shown[0]).toBe('DIAMOND_Q.uaternion_')
    expect([...store.newColumns]).toEqual(shown.slice(0, 12))
    expect(messages()).toEqual([
      { level: 'info', message: '14 キャラを読み込みました(既存 2、新規 12)' },
    ])
  })

  test('落とした userdata にないキャラは、表に出さないが並びには残す', async () => {
    const storage = createMemoryPreferenceStorage(
      savedText([{ id: 't1', name: 'メイン', columns: ['EMERALD_消えた_', 'EMERALD_N.ur_'] }]),
    )
    const store = await loadedWith(storage)
    expect(folderNames(store)).not.toContain('EMERALD_消えた_')
    expect(store.tabs[0]?.columns).toContain('EMERALD_消えた_')
  })

  test('記憶していた構成が読めなければ、既定の並びにしてログで知らせる', async () => {
    const store = await loadedWith(createMemoryPreferenceStorage('{ broken'))
    expect(folderNames(store)[0]).toBe('DIAMOND_Q.uaternion_')
    expect(store.newColumns.size).toBe(0)
    expect(messages().map(({ level }) => level)).toEqual(['error', 'info'])
  })

  test('タブを作るとそのタブを開き、空の表になる。ほかのタブのキャラも書き出しの対象のまま', async () => {
    const store = await loadedWith(createMemoryPreferenceStorage())
    const first = store.columns[0]
    if (first?.kind !== 'ok') throw new Error('先頭のキャラが読めていない')
    store.assignSlot(
      { folderName: first.character.folderName, actionId: 'targetaction', slot: 2 },
      'a',
    )
    store.addTab()
    expect(store.tabs.map(({ name }) => name)).toEqual(['タブ 1', 'タブ 2'])
    expect(store.activeTab?.name).toBe('タブ 2')
    expect(store.columns).toEqual([])
    expect(store.changedCharacters.map(({ folderName }) => folderName)).toEqual([
      first.character.folderName,
    ])
  })

  test('タブを消すと、そのキャラは最初のタブの末尾へ移り、undo で戻せる。記憶も undo に合わせる', async () => {
    const storage = createMemoryPreferenceStorage(
      savedText([
        { id: 't1', name: 'メイン', columns: ['EMERALD_N.ur_'] },
        { id: 't2', name: 'サブ', columns: ['PEARL_L.ateefah_'] },
      ]),
    )
    const store = await loadedWith(storage)
    const before = storage.saved()
    store.removeTab('t2')
    expect(store.tabs.map(({ id }) => id)).toEqual(['t1'])
    expect(folderNames(store).at(-1)).toBe('PEARL_L.ateefah_')
    expect(storage.saved()).not.toBe(before)
    store.undo()
    expect(store.tabs.map(({ id }) => id)).toEqual(['t1', 't2'])
    expect(storage.saved()).toBe(before)
  })

  test('列を別のタブに移すと、元のタブの表から消えて、移した先のタブに出る。undo で戻せる', async () => {
    const storage = createMemoryPreferenceStorage(
      savedText([
        { id: 't1', name: 'メイン', columns: ['EMERALD_N.ur_', 'PEARL_L.ateefah_'] },
        { id: 't2', name: 'サブ', columns: [] },
      ]),
    )
    const store = await loadedWith(storage)
    store.moveColumns(['EMERALD_N.ur_'], { tabId: 't2', before: null })
    expect(folderNames(store)).not.toContain('EMERALD_N.ur_')
    expect(JSON.parse(storage.saved() ?? 'null').tabs[1].columns).toEqual(['EMERALD_N.ur_'])
    store.selectTab('t2')
    expect(folderNames(store)).toEqual(['EMERALD_N.ur_'])
    store.undo()
    expect(folderNames(store)).toEqual([])
  })

  test('タブの名前を変えると記憶する。最後の1つのタブは消せない', async () => {
    const storage = createMemoryPreferenceStorage()
    const store = await loadedWith(storage)
    const only = store.tabs[0]
    if (!only) throw new Error('タブがない')
    store.renameTab(only.id, '倉庫')
    expect(JSON.parse(storage.saved() ?? 'null').tabs[0].name).toBe('倉庫')
    store.removeTab(only.id)
    expect(store.tabs).toHaveLength(1)
    expect(store.canUndo).toBe(true)
    store.undo()
    expect(store.tabs[0]?.name).toBe('タブ 1')
  })
})
