import type { CharacterFileName, UserdataSource } from '@/io/userdata-source'

// フォルダ名 → そのフォルダにあるファイルの中身。ないファイルは書かない
export type MemoryUserdata = Readonly<
  Record<string, Readonly<Partial<Record<CharacterFileName, Uint8Array>>>>
>

// ファイルの更新日時を指定しなければ、すべてこの日時にする。ZIP に書ける日時(1980年以降)にしておく
const DEFAULT_MODIFIED_AT = new Date(2026, 0, 1).getTime()

export function createMemoryUserdataSource(
  folders: MemoryUserdata,
  modifiedAt = DEFAULT_MODIFIED_AT,
): UserdataSource {
  return {
    listFolders: () => Promise.resolve(Object.keys(folders)),
    readCharacterFile: (folderName, fileName) => {
      const bytes = folders[folderName]?.[fileName]
      return Promise.resolve(bytes ? { kind: 'found', bytes, modifiedAt } : { kind: 'missing' })
    },
  }
}
