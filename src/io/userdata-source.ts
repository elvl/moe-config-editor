// userdata フォルダの読み出し口。本番用(ドロップされたフォルダ)とテスト用(メモリ上)の実装がある
export type FileRead =
  // modifiedAt はファイルの更新日時(ミリ秒)。バックアップを、元のファイルと同じ日時で ZIP に入れるため(D-045)
  | { kind: 'found'; bytes: Uint8Array; modifiedAt: number }
  | { kind: 'missing' }
  | { kind: 'unreadable'; message: string }

export const KEYCONFIG_FILE_NAME = 'keyconfig.ini'
// マクロが入っている。読むだけで、書き出さない
export const USER_DAT_FILE_NAME = 'user.dat'

// キャラのフォルダから読むファイル
export type CharacterFileName = typeof KEYCONFIG_FILE_NAME | typeof USER_DAT_FILE_NAME

export interface UserdataSource {
  // userdata の直下にあるフォルダの名前。キャラのフォルダかどうかは呼び出し側が決める
  listFolders(): Promise<string[]>
  // フォルダの直下にあるファイルを読む
  readCharacterFile(folderName: string, fileName: CharacterFileName): Promise<FileRead>
}
