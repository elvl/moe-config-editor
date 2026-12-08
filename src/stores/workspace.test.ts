import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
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
