import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, test } from 'vitest'
import { createMemoryUserdataSource, type MemoryUserdata } from '@/io/memory-userdata-source'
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
