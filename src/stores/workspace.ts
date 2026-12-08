import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { ActionId } from '@/domain/actions'
import { compareCharacters, parseCharacterFolderName, type Character } from '@/domain/character'
import { layoutOf, type KeyboardLayout } from '@/domain/keyboard'
import { sameBinding, type Binding, type Key, type SlotIndex } from '@/domain/keys'
import type { Result } from '@/domain/result'
import { buildExportArchive, exportArchiveName, type ExportOptions } from '@/formats/export-archive'
import {
  assignSlot as assignKeyconfigSlot,
  parseKeyconfig,
  readBindings,
  serializeKeyconfig,
  type Keyconfig,
  type KeyconfigParseError,
} from '@/formats/keyconfig'
import { createDroppedUserdataSource, isDirectoryEntry } from '@/io/dropped-userdata-source'
import { downloadFile } from '@/io/download'
import { readKeyboardLayoutMap } from '@/io/keyboard-layout'
import { KEYCONFIG_FILE_NAME, type FileRead, type UserdataSource } from '@/io/userdata-source'

export type LoadError =
  KeyconfigParseError | { kind: 'missing' } | { kind: 'unreadable'; message: string }

// 読み込んだ時点の内容。変更済みかどうかを求めるために、編集しても変えない
export type LoadedCharacter = {
  character: Character
  keyconfig: Result<Keyconfig, LoadError>
}

// 編集中の内容。キャラのフォルダ名 → keyconfig.ini。読み込めたキャラだけを持つ。
// 書き換えるときは新しい値を作る(後で undo の履歴にするため。architecture.md の 3)
export type WorkspaceDocument = ReadonlyMap<string, Keyconfig>

export type WorkspaceLoadState =
  | { kind: 'empty' }
  | { kind: 'loading' }
  | { kind: 'rejected'; reason: 'not-a-folder' }
  | { kind: 'loaded'; baseline: readonly LoadedCharacter[]; document: WorkspaceDocument }

// 1つのキャラの、1つの機能の、1つの枠
export type SlotAddress = { folderName: string; actionId: ActionId; slot: SlotIndex }

// 表の1列。ファイルに行がない機能は bindings に含まれない。
// changedActions は、読み込んだときと割り当てが違う機能(保存せず、比べて求める)
export type CharacterColumn =
  | {
      kind: 'ok'
      character: Character
      bindings: ReadonlyMap<ActionId, Binding>
      changedActions: ReadonlySet<ActionId>
    }
  | { kind: 'error'; character: Character; error: LoadError }

function changedActionsOf(
  bindings: ReadonlyMap<ActionId, Binding>,
  baseline: ReadonlyMap<ActionId, Binding>,
): Set<ActionId> {
  // 編集で行が消えることはないので、編集後の側から比べれば足りる
  const changed = new Set<ActionId>()
  for (const [actionId, binding] of bindings) {
    const original = baseline.get(actionId)
    if (!original || !sameBinding(binding, original)) changed.add(actionId)
  }
  return changed
}

function columnOf(
  { character, keyconfig }: LoadedCharacter,
  document: WorkspaceDocument,
): CharacterColumn {
  if (!keyconfig.ok) return { kind: 'error', character, error: keyconfig.error }
  const edited = document.get(character.folderName) ?? keyconfig.value
  const bindings = readBindings(edited)
  return {
    kind: 'ok',
    character,
    bindings,
    changedActions: changedActionsOf(bindings, readBindings(keyconfig.value)),
  }
}

function documentOf(characters: readonly LoadedCharacter[]): WorkspaceDocument {
  return new Map(
    characters.flatMap(({ character, keyconfig }) =>
      keyconfig.ok ? [[character.folderName, keyconfig.value] as const] : [],
    ),
  )
}

function keyconfigOf(read: FileRead): Result<Keyconfig, LoadError> {
  switch (read.kind) {
    case 'found':
      return parseKeyconfig(read.bytes)
    case 'missing':
      return { ok: false, error: { kind: 'missing' } }
    case 'unreadable':
      return { ok: false, error: { kind: 'unreadable', message: read.message } }
  }
}

async function readCharacters(source: UserdataSource): Promise<LoadedCharacter[]> {
  // 命名規則に合わないフォルダは、ユーザーが自分で作ったものかもしれないので中に入らない
  const characters = (await source.listFolders()).flatMap(
    (folderName) => parseCharacterFolderName(folderName) ?? [],
  )
  return Promise.all(
    characters.map(async (character) => ({
      character,
      keyconfig: keyconfigOf(await source.readKeyconfig(character.folderName)),
    })),
  )
}

export const useWorkspaceStore = defineStore('workspace', () => {
  // 中身は書き換えずに丸ごと差し替えるので、深い追跡は要らない
  const loadState = shallowRef<WorkspaceLoadState>({ kind: 'empty' })

  // キー入力をゲームの表記に変えるための配列。調べられなければ、利用者の多い日本語配列とみなす(D-018)
  const keyboardLayout = ref<KeyboardLayout>('jis')

  // 既定の並び順に並べた表の列。保存せずに読み込んだ内容から求める
  const columns = computed(() => {
    const state = loadState.value
    return state.kind === 'loaded'
      ? state.baseline
          .toSorted((a, b) => compareCharacters(a.character, b.character))
          .map((character) => columnOf(character, state.document))
      : []
  })

  async function load(source: UserdataSource) {
    loadState.value = { kind: 'loading' }
    const baseline = await readCharacters(source)
    loadState.value = { kind: 'loaded', baseline, document: documentOf(baseline) }
  }

  // 読み込んだときから割り当てを変えたキャラ。書き出す対象
  const changedCharacters = computed(() =>
    columns.value.flatMap((column) =>
      column.kind === 'ok' && column.changedActions.size > 0 ? [column.character] : [],
    ),
  )

  // 書き出しても、変更済みのまま残す。展開したかどうかはツールから分からないため(D-020)
  function buildExport(options: ExportOptions) {
    const state = loadState.value
    if (state.kind !== 'loaded') throw new Error('読み込む前に書き出そうとした')
    const files = changedCharacters.value.map(({ folderName }) => {
      const original = state.baseline.find(({ character }) => character.folderName === folderName)
      const edited = state.document.get(folderName)
      // 変更したキャラは、読み込めたキャラだけ
      if (!original?.keyconfig.ok || !edited) throw new Error(`書き出せないキャラ: ${folderName}`)
      return {
        path: `${folderName}/${KEYCONFIG_FILE_NAME}`,
        original: serializeKeyconfig(original.keyconfig.value),
        edited: serializeKeyconfig(edited),
      }
    })
    return {
      fileName: exportArchiveName(options.exportedAt),
      bytes: buildExportArchive(files, options),
    }
  }

  function downloadExport(includeBackup: boolean) {
    const { fileName, bytes } = buildExport({ includeBackup, exportedAt: new Date() })
    downloadFile(fileName, bytes, 'application/zip')
  }

  function assignSlot({ folderName, actionId, slot }: SlotAddress, key: Key | null) {
    const state = loadState.value
    const keyconfig = state.kind === 'loaded' ? state.document.get(folderName) : undefined
    // 画面は、読み込めたキャラの枠しか編集させない
    if (state.kind !== 'loaded' || !keyconfig) {
      throw new Error(`編集できないキャラの枠を書き換えようとした: ${folderName}`)
    }
    const document = new Map(state.document)
    document.set(folderName, assignKeyconfigSlot(keyconfig, actionId, slot, key))
    loadState.value = { ...state, document }
  }

  async function loadDropped(entry: FileSystemEntry | null) {
    if (!entry || !isDirectoryEntry(entry)) {
      loadState.value = { kind: 'rejected', reason: 'not-a-folder' }
      return
    }
    // 配列は Windows の設定で変えられるので、読み込むたびに調べ直す
    const layoutMap = await readKeyboardLayoutMap()
    if (layoutMap) keyboardLayout.value = layoutOf(layoutMap)
    await load(await createDroppedUserdataSource(entry))
  }

  return {
    loadState,
    keyboardLayout,
    columns,
    changedCharacters,
    load,
    loadDropped,
    assignSlot,
    buildExport,
    downloadExport,
  }
})
