import { zipSync } from 'fflate'

// 書き出しの ZIP(D-014)。ユーザーが userdata に上書きで展開するので、中は userdata からの相対パスで並べる。
// 日本語のキャラ名のパスは、fflate が UTF-8 で書き、UTF-8 だという印(ZIP の汎用フラグの bit 11)を付ける

// path は userdata からの相対パス(例: `PEARL_L.lewellyn_/keyconfig.ini`)
export type ExportedFile = { path: string; original: Uint8Array; edited: Uint8Array }

export type ExportOptions = { includeBackup: boolean; exportedAt: Date }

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
  files: readonly ExportedFile[],
  { includeBackup, exportedAt }: ExportOptions,
): Uint8Array {
  const backupRoot = `backup/${timestampOf(exportedAt)}`
  return zipSync(
    Object.fromEntries([
      ...files.map(({ path, edited }) => [path, edited] as const),
      ...(includeBackup
        ? files.map(({ path, original }) => [`${backupRoot}/${path}`, original] as const)
        : []),
    ]),
  )
}
