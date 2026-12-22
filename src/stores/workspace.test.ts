import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ACTIONS, type ActionId } from '@/domain/actions'
import { cellRange } from '@/domain/grid'
import { blankKeyconfig, serializeKeyconfig } from '@/formats/keyconfig'
import { createMemoryPreferenceStorage } from '@/io/memory-preference-storage'
import { createMemoryUserdataSource, type MemoryUserdata } from '@/io/memory-userdata-source'
import { useStatusLogStore } from '@/stores/status-log'
import { useWorkspaceStore } from '@/stores/workspace'
import { TEXT } from '@/text/text'

const fixturesRoot = join(process.cwd(), 'fixtures/userdata')

function fixtureFile(folder: string, fileName: string): Uint8Array {
  return new Uint8Array(readFileSync(join(fixturesRoot, folder, fileName)))
}

function fixtures(): MemoryUserdata {
  return Object.fromEntries(
    readdirSync(fixturesRoot).map((folder) => [
      folder,
      {
        'keyconfig.ini': fixtureFile(folder, 'keyconfig.ini'),
        'user.dat': fixtureFile(folder, 'user.dat'),
      },
    ]),
  )
}

const brokenKeyconfig = {
  'keyconfig.ini': Uint8Array.from('not a keyconfig', (char) => char.charCodeAt(0)),
}

async function loaded(folders: MemoryUserdata) {
  const store = useWorkspaceStore()
  await store.load(createMemoryUserdataSource(folders))
  if (store.loadStatus.kind !== 'idle')
    throw new Error(`読み込めていない: ${store.loadStatus.kind}`)
  return store
}

function okColumn(store: ReturnType<typeof useWorkspaceStore>, name: string) {
  const column = store.columns.find(
    (candidate) => candidate.kind === 'ok' && candidate.character.name === name,
  )
  if (column?.kind !== 'ok') throw new Error(`読み込めていない: ${name}`)
  return column
}

describe('userdata の読み込み', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test('読み込む前から、空のタブとサンドボックスがあり、表を出せる', () => {
    const store = useWorkspaceStore()
    expect(store.columns).toEqual([])
    expect(store.allTabs.map(({ name }) => name)).toEqual([
      TEXT.tabBar.defaultName(1),
      TEXT.tabBar.sandbox,
    ])
    expect(store.sandboxTab.columns).toHaveLength(10)
  })

  test('全サーバーのキャラを、サーバー D、P、E の順、その中は名前順に並べる', async () => {
    const store = await loaded(fixtures())
    expect(store.columns.map(({ id }) => id)).toEqual([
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
      gone: {},
      window_setting: brokenKeyconfig,
      backup: {},
    })
    expect(store.columns).toHaveLength(14)
  })

  test('解析できないファイルがあっても、他のキャラは読み込み、そのキャラだけをエラーにする', async () => {
    const store = await loaded({
      'PEARL_L.lewellyn_': fixtures()['PEARL_L.lewellyn_'] ?? {},
      'PEARL_B.roken_': brokenKeyconfig,
    })
    expect(
      store.columns.map((column) => [
        column.id,
        column.kind === 'error' ? column.error.kind : column.kind,
      ]),
    ).toEqual([
      ['PEARL_B.roken_', 'missing-header'],
      ['PEARL_L.lewellyn_', 'ok'],
    ])
  })

  test('keyconfig.ini がないキャラは、すべて空きで始め、変更済みにはせず、ないことを知らせる', async () => {
    const { 'user.dat': userDat } = fixtures()['PEARL_L.lewellyn_'] ?? {}
    const store = await loaded({ 'PEARL_M.issing_': { 'user.dat': userDat } })
    const missing = okColumn(store, 'Missing')
    expect(missing.bindings.get('moveforward')).toEqual([null, null, null])
    expect(missing.changedActions).toEqual(new Set())
    expect(store.changedCharacters).toEqual([])
    expect(useStatusLogStore().entries.at(-1)).toMatchObject({
      level: 'info',
      message: TEXT.statusLog.keyconfigMissing(1, 'Missing'),
    })
  })

  test('各列は、機能ごとに割り当てたキーを持つ', async () => {
    const store = await loaded(fixtures())
    const llewellyn = store.columns.find(({ id }) => id === 'PEARL_L.lewellyn_')
    expect(llewellyn?.kind === 'ok' && llewellyn.bindings.get('targetaction')).toEqual([
      '4',
      '5',
      null,
    ])
  })

  test('マクロ(user.dat)を読めないキャラがいても、キー設定は読み込み、読めなかったことを知らせる', async () => {
    const llewellyn = fixtures()['PEARL_L.lewellyn_'] ?? {}
    const store = await loaded({
      'PEARL_L.lewellyn_': llewellyn,
      'PEARL_M.issing_': { 'keyconfig.ini': llewellyn['keyconfig.ini'] },
      'PEARL_B.roken_': { ...llewellyn, 'user.dat': new Uint8Array(10) },
    })
    expect(store.columns.map(({ kind }) => kind)).toEqual(['ok', 'ok', 'ok'])
    expect(useStatusLogStore().entries.at(-1)).toMatchObject({
      level: 'error',
      message: TEXT.statusLog.macrosUnreadable(2, 'Broken、Missing'),
    })
  })

  test('読み込んだキャラのマクロを、列ごとに引ける。架空のキャラにはない', async () => {
    const store = await loaded(fixtures())
    expect(store.macrosOf('PEARL_L.lewellyn_')?.[0]?.title).toBe('ロックターゲット')
    expect(store.macrosOf(store.sandboxTab.columns[0] ?? '')).toBeNull()
  })

  test('フォルダではないものが落とされたら、読み込まずに断る', async () => {
    const store = useWorkspaceStore()
    await store.loadDropped(null)
    expect(store.loadStatus).toEqual({ kind: 'failed', reason: 'not-a-folder' })
  })

  test('キャラのフォルダが1つもなければ、読み込みに失敗したとして、表示中の内容を残す', async () => {
    const store = await loaded(fixtures())
    await store.load(createMemoryUserdataSource({ 'not-a-character': {} }))
    expect(store.loadStatus).toEqual({ kind: 'failed', reason: 'no-characters' })
    expect(store.columns).toHaveLength(14)
    store.dismissLoadFailure()
    expect(store.loadStatus).toEqual({ kind: 'idle' })
  })
})

describe('枠の編集', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test('枠にキーを割り当てると、その列の割り当てが変わる', async () => {
    const store = await loaded(fixtures())
    store.assignSlot({ columnId: 'PEARL_L.lewellyn_', actionId: 'targetaction', slot: 2 }, 'a')
    expect(okColumn(store, 'Llewellyn').bindings.get('targetaction')).toEqual(['4', '5', 'a'])
  })

  test('null を割り当てると、その枠を空きにする', async () => {
    const store = await loaded(fixtures())
    store.assignSlot({ columnId: 'PEARL_L.lewellyn_', actionId: 'targetaction', slot: 0 }, null)
    expect(okColumn(store, 'Llewellyn').bindings.get('targetaction')).toEqual([null, '5', null])
  })

  test('読み込んだときと割り当てが違う機能だけを、変更済みとする', async () => {
    const store = await loaded(fixtures())
    expect(okColumn(store, 'Llewellyn').changedActions).toEqual(new Set())
    store.assignSlot({ columnId: 'PEARL_L.lewellyn_', actionId: 'targetaction', slot: 2 }, 'a')
    expect(okColumn(store, 'Llewellyn').changedActions).toEqual(new Set(['targetaction']))
    expect(okColumn(store, 'Quaternion').changedActions).toEqual(new Set())
  })

  test('割り当てを元に戻すと、変更済みではなくなる', async () => {
    const store = await loaded(fixtures())
    const address = { columnId: 'PEARL_L.lewellyn_', actionId: 'targetaction', slot: 2 } as const
    store.assignSlot(address, 'a')
    store.assignSlot(address, null)
    expect(okColumn(store, 'Llewellyn').changedActions).toEqual(new Set())
  })

  test('ファイルに行がない機能にキーを割り当てると、その機能の割り当てが現れ、変更済みになる', async () => {
    const store = await loaded(fixtures())
    // Zeephyr は古い形式で、ショートカット2 の行がない
    store.assignSlot({ columnId: 'EMERALD_Z.eephyr_', actionId: 'actionscut2_1', slot: 0 }, 'q')
    const zeephyr = okColumn(store, 'Zeephyr')
    expect(zeephyr.bindings.get('actionscut2_1')).toEqual(['q', null, null])
    expect(zeephyr.changedActions).toEqual(new Set(['actionscut2_1']))
  })

  test('ファイルに行がない機能にキーを割り当ててから空きに戻すと、変更済みではなくなる', async () => {
    const store = await loaded(fixtures())
    const address = { columnId: 'EMERALD_Z.eephyr_', actionId: 'actionscut2_1', slot: 0 } as const
    store.assignSlot(address, 'q')
    store.assignSlot(address, null)
    expect(okColumn(store, 'Zeephyr').changedActions).toEqual(new Set())
  })

  test('読み込めなかったキャラの枠を書き換えようとするのはバグなので、例外にする', async () => {
    const store = await loaded({ 'PEARL_B.roken_': brokenKeyconfig })
    expect(() => {
      store.assignSlot({ columnId: 'PEARL_B.roken_', actionId: 'jump', slot: 0 }, 'a')
    }).toThrow()
  })
})

// fixtures の keyconfig.ini の1行を書き換えた userdata。読み込んだ後にゲームで設定を変えたことにする
function withKeyconfigLine(
  folders: MemoryUserdata,
  folder: string,
  from: string,
  to: string,
): MemoryUserdata {
  const original = folders[folder]?.['keyconfig.ini']
  if (!original) throw new Error(`keyconfig.ini がない: ${folder}`)
  const text = String.fromCharCode(...original)
  if (!text.includes(`\r\n${from}\r\n`)) throw new Error(`行がない: ${from}`)
  const changed = text.replace(`\r\n${from}\r\n`, `\r\n${to}\r\n`)
  return {
    ...folders,
    [folder]: {
      ...folders[folder],
      'keyconfig.ini': Uint8Array.from(changed, (c) => c.charCodeAt(0)),
    },
  }
}

function bindingOf(store: ReturnType<typeof useWorkspaceStore>, name: string, actionId: ActionId) {
  const column = store.columns.find(
    (candidate) => candidate.kind === 'ok' && candidate.character.name === name,
  )
  return column?.kind === 'ok' ? column.bindings.get(actionId) : undefined
}

const llewellyn = 'PEARL_L.lewellyn_'
const ateefah = 'PEARL_L.ateefah_'

describe('書き出し', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  const exportedAt = new Date(2026, 11, 9, 15, 30, 4)

  test('割り当てを変えたキャラだけを、変更したキャラとする', async () => {
    const store = await loaded(fixtures())
    expect(store.changedCharacters).toEqual([])
    store.assignSlot({ columnId: llewellyn, actionId: 'targetaction', slot: 2 }, 'a')
    expect(store.changedCharacters.map(({ name }) => name)).toEqual(['Llewellyn'])
  })

  const keyconfigOnly = { characters: 'changed', userDat: false } as const

  test('変更したキャラの keyconfig.ini を、変えていない行は元のバイト列のまま入れ、読み込んだときのファイルをそのままバックアップに入れる', async () => {
    const original = fixtureFile(llewellyn, 'keyconfig.ini')
    const store = await loaded(fixtures())
    store.assignSlot({ columnId: llewellyn, actionId: 'targetaction', slot: 2 }, 'a')
    const { fileName, bytes } = store.buildExport({ backup: keyconfigOnly, exportedAt })
    expect(fileName).toBe('moe-keyconfig-20261209-153004.zip')
    const entries = unzipSync(bytes)
    expect(Object.keys(entries)).toEqual([
      `userdata/${llewellyn}/keyconfig.ini`,
      `backup/20261209-153004/userdata/${llewellyn}/keyconfig.ini`,
    ])
    const text = (data: Uint8Array | undefined) => String.fromCharCode(...(data ?? []))
    expect(text(entries[`userdata/${llewellyn}/keyconfig.ini`])).toBe(
      text(original).replace('\r\ntargetaction=4|5|NONE\r\n', '\r\ntargetaction=4|5|a\r\n'),
    )
    expect(entries[`backup/20261209-153004/userdata/${llewellyn}/keyconfig.ini`]).toEqual(original)
  })

  test('user.dat も入れるなら、変更したキャラの user.dat もバックアップに入れる', async () => {
    const store = await loaded(fixtures())
    store.assignSlot({ columnId: llewellyn, actionId: 'targetaction', slot: 2 }, 'a')
    const entries = unzipSync(
      store.buildExport({ backup: { characters: 'changed', userDat: true }, exportedAt }).bytes,
    )
    expect(Object.keys(entries).filter((path) => path.startsWith('backup/'))).toEqual([
      `backup/20261209-153004/userdata/${llewellyn}/keyconfig.ini`,
      `backup/20261209-153004/userdata/${llewellyn}/user.dat`,
    ])
    expect(entries[`backup/20261209-153004/userdata/${llewellyn}/user.dat`]).toEqual(
      fixtureFile(llewellyn, 'user.dat'),
    )
  })

  test('バックアップを全キャラにすると、変更していないキャラのファイルも入れる', async () => {
    const store = await loaded(fixtures())
    store.assignSlot({ columnId: llewellyn, actionId: 'targetaction', slot: 2 }, 'a')
    const backupRoot = 'backup/20261209-153004/userdata'
    const backupsOf = (userDat: boolean) => {
      const entries = unzipSync(
        store.buildExport({ backup: { characters: 'all', userDat }, exportedAt }).bytes,
      )
      return { entries, paths: Object.keys(entries).filter((path) => path.startsWith(backupRoot)) }
    }
    const withUserDat = backupsOf(true)
    expect(withUserDat.entries[`${backupRoot}/${ateefah}/keyconfig.ini`]).toEqual(
      fixtureFile(ateefah, 'keyconfig.ini'),
    )
    expect(withUserDat.entries[`${backupRoot}/${ateefah}/user.dat`]).toEqual(
      fixtureFile(ateefah, 'user.dat'),
    )
    expect(withUserDat.paths).toHaveLength(Object.keys(fixtures()).length * 2)
    expect(backupsOf(false).paths).toHaveLength(Object.keys(fixtures()).length)
  })

  test('変更したキャラがいなければ、全キャラのバックアップだけを入れる', async () => {
    // バックアップを取るためだけに書き出したい人がいる。編集したキャラだけでは空になるので、全キャラにする
    const store = await loaded(fixtures())
    const entries = unzipSync(store.buildExport({ backup: keyconfigOnly, exportedAt }).bytes)
    const paths = Object.keys(entries)
    expect(paths.every((path) => path.startsWith('backup/20261209-153004/userdata/'))).toBe(true)
    expect(paths).toHaveLength(Object.keys(fixtures()).length)
  })

  test('書き出しても、変更したキャラは変更済みのまま残す', async () => {
    // 展開したかどうかはツールから分からない。展開した後に userdata を落とし直せば最新になる(D-020)
    const store = await loaded(fixtures())
    store.assignSlot({ columnId: llewellyn, actionId: 'targetaction', slot: 2 }, 'a')
    store.buildExport({ backup: keyconfigOnly, exportedAt })
    expect(store.changedCharacters.map(({ name }) => name)).toEqual(['Llewellyn'])
  })
})

describe('keyconfig.ini がないキャラの書き出し', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test('編集したら、残りの機能も空きと書いた keyconfig.ini を入れ、バックアップには入れない', async () => {
    const store = await loaded({ 'PEARL_M.issing_': {} })
    store.assignSlot({ columnId: 'PEARL_M.issing_', actionId: 'jump', slot: 0 }, 'a')
    const { bytes } = store.buildExport({
      backup: { characters: 'changed', userDat: true },
      exportedAt: new Date(2026, 11, 9, 15, 30, 4),
    })
    const files = unzipSync(bytes)
    expect(Object.keys(files)).toEqual(['userdata/PEARL_M.issing_/keyconfig.ini'])
    const blank = String.fromCharCode(...serializeKeyconfig(blankKeyconfig()))
    expect(String.fromCharCode(...(files['userdata/PEARL_M.issing_/keyconfig.ini'] ?? []))).toBe(
      blank.replace('\r\njump=NONE|NONE|NONE\r\n', '\r\njump=a|NONE|NONE\r\n'),
    )
  })
})

describe('書き出しの前の読み直し', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  async function editedLlewellyn() {
    const store = await loaded(fixtures())
    store.assignSlot({ columnId: llewellyn, actionId: 'targetaction', slot: 2 }, 'a')
    return store
  }

  test('ゲームで変わった内容を取り込み、ツールでの編集は残す', async () => {
    const store = await editedLlewellyn()
    const latest = withKeyconfigLine(
      withKeyconfigLine(fixtures(), llewellyn, 'jump=SPACE|NONE|NONE', 'jump=z|NONE|NONE'),
      ateefah,
      'jump=SPACE|NONE|NONE',
      'jump=x|NONE|NONE',
    )
    await store.recheck(createMemoryUserdataSource(latest))
    expect(store.recheckStatus).toMatchObject({ kind: 'done' })
    if (store.recheckStatus.kind !== 'done') return
    expect(store.recheckStatus.updated.map(({ name }) => name)).toEqual(['Lateefah', 'Llewellyn'])
    expect(bindingOf(store, 'Llewellyn', 'jump')).toEqual(['z', null, null])
    expect(bindingOf(store, 'Llewellyn', 'targetaction')).toEqual(['4', '5', 'a'])
    expect(bindingOf(store, 'Lateefah', 'jump')).toEqual(['x', null, null])
    // ゲームでの変更は、読み直した内容(ベースライン)に入るので、変更したキャラにはならない
    expect(store.changedCharacters.map(({ name }) => name)).toEqual(['Llewellyn'])
  })

  test('ツールの編集と同じ内容がもうディスクにあれば、ぶつからず、変更したキャラでなくなる', async () => {
    // 前に書き出した ZIP を展開してから、読み込み直さずに書き出そうとしたとき
    const store = await editedLlewellyn()
    const latest = withKeyconfigLine(
      fixtures(),
      llewellyn,
      'targetaction=4|5|NONE',
      'targetaction=4|5|a',
    )
    await store.recheck(createMemoryUserdataSource(latest))
    expect(store.recheckStatus).toEqual({
      kind: 'done',
      updated: [expect.objectContaining({ name: 'Llewellyn' })],
    })
    expect(store.changedCharacters).toEqual([])
  })

  describe('ゲームとツールで同じ機能を違う割り当てにしていたら', () => {
    const latest = () =>
      withKeyconfigLine(fixtures(), llewellyn, 'targetaction=4|5|NONE', 'targetaction=4|5|b')

    test('どちらを使うか選ばれるまで、表の内容を変えない', async () => {
      const store = await editedLlewellyn()
      await store.recheck(createMemoryUserdataSource(latest()))
      expect(store.recheckStatus).toMatchObject({
        kind: 'conflicts',
        conflicts: [
          {
            character: { name: 'Llewellyn' },
            conflict: { actionId: 'targetaction', game: ['4', '5', 'b'], tool: ['4', '5', 'a'] },
          },
        ],
      })
      expect(bindingOf(store, 'Llewellyn', 'targetaction')).toEqual(['4', '5', 'a'])
    })

    test('ツールを選ぶと、ツールの割り当てにする', async () => {
      const store = await editedLlewellyn()
      await store.recheck(createMemoryUserdataSource(latest()))
      store.resolveConflicts('tool')
      expect(store.recheckStatus).toMatchObject({ kind: 'done' })
      expect(bindingOf(store, 'Llewellyn', 'targetaction')).toEqual(['4', '5', 'a'])
      expect(store.changedCharacters.map(({ name }) => name)).toEqual(['Llewellyn'])
    })

    test('ゲームを選ぶと、ゲームの割り当てにする', async () => {
      const store = await editedLlewellyn()
      await store.recheck(createMemoryUserdataSource(latest()))
      store.resolveConflicts('game')
      expect(bindingOf(store, 'Llewellyn', 'targetaction')).toEqual(['4', '5', 'b'])
      expect(store.changedCharacters).toEqual([])
    })
  })

  test('読み直した時刻を読み込んだ時刻にし、バックアップは読み直したファイルにする', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 9, 15, 0, 0))
    const store = await editedLlewellyn()
    expect(store.loadedAt).toBe(new Date(2026, 11, 9, 15, 0, 0).getTime())
    vi.setSystemTime(new Date(2026, 11, 9, 15, 30, 0))
    const latest = withKeyconfigLine(
      fixtures(),
      llewellyn,
      'jump=SPACE|NONE|NONE',
      'jump=z|NONE|NONE',
    )
    await store.recheck(createMemoryUserdataSource(latest))
    expect(store.loadedAt).toBe(new Date(2026, 11, 9, 15, 30, 0).getTime())
    const entries = unzipSync(
      store.buildExport({
        backup: { characters: 'changed', userDat: false },
        exportedAt: new Date(2026, 11, 9, 15, 31, 0),
      }).bytes,
    )
    expect(entries[`backup/20261209-153100/userdata/${llewellyn}/keyconfig.ini`]).toEqual(
      latest[llewellyn]?.['keyconfig.ini'],
    )
  })

  test('キャラのフォルダが1つもなければ失敗とし、表示中の内容を残す', async () => {
    const store = await editedLlewellyn()
    await store.recheck(createMemoryUserdataSource({ 'not-a-character': {} }))
    expect(store.recheckStatus).toEqual({ kind: 'failed', reason: 'no-characters' })
    expect(bindingOf(store, 'Llewellyn', 'targetaction')).toEqual(['4', '5', 'a'])
  })

  test('フォルダではないものが落とされたら、読み直さずに断る', async () => {
    const store = await editedLlewellyn()
    await store.recheckDropped(null)
    expect(store.recheckStatus).toEqual({ kind: 'failed', reason: 'not-a-folder' })
  })
})

describe('範囲の書き換えと undo/redo', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  const quaternion = 'DIAMOND_Q.uaternion_'

  test('複数のセルを、1回の操作で書き換える', async () => {
    const store = await loaded(fixtures())
    store.setBindings([
      { columnId: llewellyn, actionId: 'jump', binding: ['a', null, null] },
      { columnId: quaternion, actionId: 'jump', binding: ['b', null, null] },
    ])
    expect(bindingOf(store, 'Llewellyn', 'jump')).toEqual(['a', null, null])
    expect(bindingOf(store, 'Quaternion', 'jump')).toEqual(['b', null, null])
  })

  test('読み込めなかったキャラのセルは、書き換えずに飛ばす', async () => {
    const store = await loaded({ ...fixtures(), 'PEARL_B.roken_': brokenKeyconfig })
    store.setBindings([
      { columnId: 'PEARL_B.roken_', actionId: 'jump', binding: ['a', null, null] },
      { columnId: llewellyn, actionId: 'jump', binding: ['a', null, null] },
    ])
    expect(bindingOf(store, 'Llewellyn', 'jump')).toEqual(['a', null, null])
  })

  test('undo で1回の操作をまとめて戻し、redo でやり直す', async () => {
    const store = await loaded(fixtures())
    const before = bindingOf(store, 'Llewellyn', 'jump')
    store.setBindings([
      { columnId: llewellyn, actionId: 'jump', binding: ['a', null, null] },
      { columnId: quaternion, actionId: 'jump', binding: ['b', null, null] },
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
    store.assignSlot({ columnId: llewellyn, actionId: 'targetaction', slot: 0 }, 'a')
    store.assignSlot({ columnId: llewellyn, actionId: 'targetaction', slot: 1 }, 'b')
    store.undo()
    expect(bindingOf(store, 'Llewellyn', 'targetaction')).toEqual(['a', '5', null])
  })

  test('割り当てが変わらない操作は、履歴に積まない', async () => {
    const store = await loaded(fixtures())
    store.assignSlot({ columnId: llewellyn, actionId: 'targetaction', slot: 0 }, '4')
    expect(store.canUndo).toBe(false)
  })

  test('undo の後に新しい操作をすると、redo できなくなる', async () => {
    const store = await loaded(fixtures())
    store.assignSlot({ columnId: llewellyn, actionId: 'targetaction', slot: 0 }, 'a')
    store.undo()
    store.assignSlot({ columnId: llewellyn, actionId: 'targetaction', slot: 0 }, 'b')
    expect(store.canRedo).toBe(false)
  })

  test('読み込み直すと、履歴は消える', async () => {
    const store = await loaded(fixtures())
    store.assignSlot({ columnId: llewellyn, actionId: 'targetaction', slot: 0 }, 'a')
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
    return store.columns.map(({ id }) => id)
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
    expect(messages()).toEqual([{ level: 'info', message: TEXT.statusLog.loaded(14) }])
    expect(JSON.parse(storage.saved() ?? 'null')).toMatchObject({
      version: 2,
      tabs: [{ columns: folderNames(store) }],
      // サンドボックスは空の列を並べて始め、空の列の中身は記憶しない
      sandbox: { columns: store.sandboxTab.columns, characters: [] },
    })
    expect(store.sandboxTab.columns).toHaveLength(10)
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
      { level: 'info', message: TEXT.statusLog.loadedWithNew(14, 2, 12) },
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
      { columnId: first.character.folderName, actionId: 'targetaction', slot: 2 },
      'a',
    )
    store.addTab()
    expect(store.tabs.map(({ name }) => name)).toEqual([
      TEXT.tabBar.defaultName(1),
      TEXT.tabBar.defaultName(2),
    ])
    expect(store.activeTab?.name).toBe(TEXT.tabBar.defaultName(2))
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
    expect(store.tabs[0]?.name).toBe(TEXT.tabBar.defaultName(1))
  })
})

describe('サンドボックス', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  async function loadedWith(storage = createMemoryPreferenceStorage()) {
    useWorkspaceStore().connectStorage(storage)
    const store = await loaded(fixtures())
    store.selectTab(store.sandboxTab.id)
    return store
  }

  function sandboxColumns(store: ReturnType<typeof useWorkspaceStore>) {
    return store.columns.flatMap((column) => (column.kind === 'sandbox' ? [column] : []))
  }

  function savedSandbox(storage: ReturnType<typeof createMemoryPreferenceStorage>) {
    return JSON.parse(storage.saved() ?? 'null').sandbox
  }

  test('サンドボックスのタブは最後にあり、空の架空のキャラが10列並ぶ', async () => {
    const store = await loadedWith()
    expect(store.allTabs.at(-1)?.id).toBe(store.sandboxTab.id)
    expect(sandboxColumns(store)).toHaveLength(10)
    expect(
      sandboxColumns(store).every(({ name, bindings }) => name === '' && bindings.size === 0),
    ).toBe(true)
  })

  test('架空のキャラにキーを割り当てると記憶し、書き出しの対象にはならない。undo で戻せる', async () => {
    const storage = createMemoryPreferenceStorage()
    const store = await loadedWith(storage)
    const [first] = store.sandboxTab.columns
    if (!first) throw new Error('列がない')
    store.assignSlot({ columnId: first, actionId: 'jump', slot: 0 }, 'SPACE')
    expect(sandboxColumns(store)[0]?.bindings.get('jump')).toEqual(['SPACE', null, null])
    expect(savedSandbox(storage).characters).toEqual([
      { id: first, name: '', bindings: { jump: ['SPACE', null, null] } },
    ])
    expect(store.changedCharacters).toEqual([])
    store.undo()
    expect(savedSandbox(storage).characters).toEqual([])
  })

  test('名前を付け、記憶した内容は次に読み込んだときに戻る', async () => {
    const storage = createMemoryPreferenceStorage()
    const store = await loadedWith(storage)
    const [, second] = store.sandboxTab.columns
    if (!second) throw new Error('列がない')
    store.renameSandboxCharacter(second, 'テンプレ')
    store.assignSlot({ columnId: second, actionId: 'jump', slot: 1 }, 'a')

    setActivePinia(createPinia())
    const reloaded = await loadedWith(storage)
    expect(reloaded.sandboxTab.columns).toEqual(store.sandboxTab.columns)
    expect(sandboxColumns(reloaded)[1]).toMatchObject({ name: 'テンプレ' })
    expect(sandboxColumns(reloaded)[1]?.bindings.get('jump')).toEqual([null, 'a', null])
  })

  test('列を足すと末尾に空の列が増え、選んだ列を消せる。消しても undo で戻せる', async () => {
    const store = await loadedWith()
    store.addSandboxColumn()
    expect(store.sandboxTab.columns).toHaveLength(11)
    const [first, second] = store.sandboxTab.columns
    if (!first || !second) throw new Error('列がない')
    store.renameSandboxCharacter(first, '消す')
    store.removeSandboxColumns([first, second])
    expect(store.sandboxTab.columns).toHaveLength(9)
    store.undo()
    expect(store.sandboxTab.columns.slice(0, 2)).toEqual([first, second])
    expect(sandboxColumns(store)[0]?.name).toBe('消す')
  })

  test('実在のキャラを複製すると、キーと名前を空の列に前から写す。空の列が足りなければ足す', async () => {
    const store = await loadedWith()
    const [first] = store.sandboxTab.columns
    if (!first) throw new Error('列がない')
    store.renameSandboxCharacter(first, '使用中')
    const real = store.tabs[0]?.columns ?? []
    store.duplicateToSandbox(real)
    const columns = sandboxColumns(store)
    // 使っている1列目は飛ばし、残りの空の9列と、足した列に写す
    expect(columns).toHaveLength(1 + real.length)
    expect(columns[0]?.name).toBe('使用中')
    expect(columns[1]?.name).toBe('Quaternion')
    const llewellyn = columns.find(({ name }) => name === 'Llewellyn')
    expect(llewellyn?.bindings.get('targetaction')).toEqual(['4', '5', null])
    expect(useStatusLogStore().entries.at(-1)?.message).toBe(TEXT.statusLog.duplicatedToSandbox(14))
    // 1回の undo で、写したものも足した列も戻る
    store.undo()
    expect(sandboxColumns(store)).toHaveLength(10)
  })

  test('実在のキャラの列を丸ごとコピーして架空のキャラに貼ると、キーだけが写る', async () => {
    const store = await loadedWith()
    store.selectTab(store.tabs[0]?.id ?? '')
    const all = { rows: ACTIONS.length - 1 }
    const llewellynIndex = store.columns.findIndex(({ id }) => id === 'PEARL_L.lewellyn_')
    const copied = store.copyRange(
      cellRange({ column: llewellynIndex, row: 0 }, { column: llewellynIndex, row: all.rows }),
    )
    store.selectTab(store.sandboxTab.id)
    store.pasteRange(cellRange({ column: 0, row: 0 }, { column: 0, row: all.rows }), copied)
    expect(sandboxColumns(store)[0]?.name).toBe('')
    expect(sandboxColumns(store)[0]?.bindings.get('targetaction')).toEqual(['4', '5', null])
  })

  test('読み込む前からサンドボックスを使え、読み込んだ後もその内容が残る', async () => {
    const store = useWorkspaceStore()
    store.connectStorage(createMemoryPreferenceStorage())
    const [first] = store.sandboxTab.columns
    if (!first) throw new Error('列がない')
    store.renameSandboxCharacter(first, '読み込む前')
    await loaded(fixtures())
    store.selectTab(store.sandboxTab.id)
    expect(sandboxColumns(store)[0]?.name).toBe('読み込む前')
  })

  test('前の形式で記憶していたときは、タブの構成はそのままで、サンドボックスは空の列で始める', async () => {
    const storage = createMemoryPreferenceStorage(
      JSON.stringify({
        version: 1,
        tabs: [{ id: 't1', name: 'メイン', columns: ['EMERALD_N.ur_'] }],
      }),
    )
    const store = await loadedWith(storage)
    expect(store.tabs[0]?.name).toBe('メイン')
    expect(sandboxColumns(store)).toHaveLength(10)
  })
})
