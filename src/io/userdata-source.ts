// userdata フォルダの読み出し口。本番用(ドロップされたフォルダ)とテスト用(メモリ上)の実装がある
export type FileRead =
  | { kind: 'found'; bytes: Uint8Array }
  | { kind: 'missing' }
  | { kind: 'unreadable'; message: string }

export interface UserdataSource {
  // userdata の直下にあるフォルダの名前。キャラのフォルダかどうかは呼び出し側が決める
  listFolders(): Promise<string[]>
  // フォルダの直下にある keyconfig.ini を読む
  readKeyconfig(folderName: string): Promise<FileRead>
}

export const KEYCONFIG_FILE_NAME = 'keyconfig.ini'
