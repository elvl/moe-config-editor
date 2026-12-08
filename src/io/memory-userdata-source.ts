import type { UserdataSource } from '@/io/userdata-source'

// フォルダ名 → keyconfig.ini の中身。null は keyconfig.ini のないフォルダ
export type MemoryUserdata = Readonly<Record<string, Uint8Array | null>>

export function createMemoryUserdataSource(folders: MemoryUserdata): UserdataSource {
  return {
    listFolders: () => Promise.resolve(Object.keys(folders)),
    readKeyconfig: (folderName) => {
      const bytes = folders[folderName]
      return Promise.resolve(bytes ? { kind: 'found', bytes } : { kind: 'missing' })
    },
  }
}
