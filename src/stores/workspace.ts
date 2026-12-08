import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { ActionId } from '@/domain/actions'
import { compareCharacters, parseCharacterFolderName, type Character } from '@/domain/character'
import type { Binding } from '@/domain/keys'
import type { Result } from '@/domain/result'
import {
  parseKeyconfig,
  readBindings,
  type Keyconfig,
  type KeyconfigParseError,
} from '@/formats/keyconfig'
import { createDroppedUserdataSource, isDirectoryEntry } from '@/io/dropped-userdata-source'
import type { FileRead, UserdataSource } from '@/io/userdata-source'

export type LoadError =
  KeyconfigParseError | { kind: 'missing' } | { kind: 'unreadable'; message: string }

export type LoadedCharacter = {
  character: Character
  keyconfig: Result<Keyconfig, LoadError>
}

// 表の1列。ファイルに行がない機能は bindings に含まれない
export type CharacterColumn =
  | { kind: 'ok'; character: Character; bindings: ReadonlyMap<ActionId, Binding> }
  | { kind: 'error'; character: Character; error: LoadError }

function columnOf({ character, keyconfig }: LoadedCharacter): CharacterColumn {
  return keyconfig.ok
    ? { kind: 'ok', character, bindings: readBindings(keyconfig.value) }
    : { kind: 'error', character, error: keyconfig.error }
}

// 読み込んだ内容は、M2 以降でベースライン(ディスクから読み込んだ時点の内容)になる
export type WorkspaceLoadState =
  | { kind: 'empty' }
  | { kind: 'loading' }
  | { kind: 'rejected'; reason: 'not-a-folder' }
  | { kind: 'loaded'; characters: readonly LoadedCharacter[] }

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
  const loadState = ref<WorkspaceLoadState>({ kind: 'empty' })

  // 既定の並び順に並べた表の列。保存せずに読み込んだ内容から求める
  const columns = computed(() =>
    loadState.value.kind === 'loaded'
      ? loadState.value.characters
          .toSorted((a, b) => compareCharacters(a.character, b.character))
          .map(columnOf)
      : [],
  )

  async function load(source: UserdataSource) {
    loadState.value = { kind: 'loading' }
    loadState.value = { kind: 'loaded', characters: await readCharacters(source) }
  }

  async function loadDropped(entry: FileSystemEntry | null) {
    if (!entry || !isDirectoryEntry(entry)) {
      loadState.value = { kind: 'rejected', reason: 'not-a-folder' }
      return
    }
    await load(await createDroppedUserdataSource(entry))
  }

  return { loadState, columns, load, loadDropped }
})
