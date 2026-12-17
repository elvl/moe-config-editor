import { zipSync } from 'fflate'

// 書き出しの ZIP(D-014)。書き換えたファイルは userdata フォルダの下に、元のファイルは backup/<日時>/userdata の下に入れる。
// 展開ソフトや展開先が人によって違っても、展開してできた userdata フォルダでゲームの userdata を上書きすれば
// 反映でき、バックアップの userdata フォルダで上書きすれば元に戻せるように(D-046)。
// 日本語のキャラ名のパスは、fflate が UTF-8 で書き、UTF-8 だという印(ZIP の汎用フラグの bit 11)を付ける

const USERDATA_FOLDER = 'userdata'

// path は userdata からの相対パス(例: `PEARL_L.lewellyn_/keyconfig.ini`)
export type ArchiveFile = { path: string; bytes: Uint8Array }

// バックアップは、元のファイルの更新日時(ミリ秒)のまま入れる。展開するときにエクスプローラーが出す
// 上書きの確認で、ゲームがその後に書き直したファイルのほうが新しいと分かるように(D-045)
export type BackupFile = ArchiveFile & { modifiedAt: number }

export type ExportContents = { edited: readonly ArchiveFile[]; backup: readonly BackupFile[] }

// ZIP の名前とバックアップのフォルダ名で同じ日時を使い、どの書き出しの控えか分かるようにする
function timestampOf(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-` +
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  )
}

export function exportArchiveName(exportedAt: Date): string {
  return `moe-keyconfig-${timestampOf(exportedAt)}.zip`
}

export function buildExportArchive(
  { edited, backup }: ExportContents,
  exportedAt: Date,
): Uint8Array {
  const backupRoot = `backup/${timestampOf(exportedAt)}/${USERDATA_FOLDER}`
  return zipSync(
    Object.fromEntries([
      ...edited.map(
        ({ path, bytes }) =>
          [`${USERDATA_FOLDER}/${path}`, [bytes, { mtime: exportedAt }]] as const,
      ),
      ...backup.map(
        ({ path, bytes, modifiedAt }) =>
          [`${backupRoot}/${path}`, [bytes, { mtime: modifiedAt }]] as const,
      ),
    ]),
  )
}
