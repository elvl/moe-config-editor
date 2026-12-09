import type { CharacterFileName, UserdataSource } from '@/io/userdata-source'

// フォルダ名 → そのフォルダにあるファイルの中身。ないファイルは書かない
export type MemoryUserdata = Readonly<
  Record<string, Readonly<Partial<Record<CharacterFileName, Uint8Array>>>>
>

export function createMemoryUserdataSource(folders: MemoryUserdata): UserdataSource {
  return {
    listFolders: () => Promise.resolve(Object.keys(folders)),
    readCharacterFile: (folderName, fileName) => {
      const bytes = folders[folderName]?.[fileName]
      return Promise.resolve(bytes ? { kind: 'found', bytes } : { kind: 'missing' })
    },
  }
}
