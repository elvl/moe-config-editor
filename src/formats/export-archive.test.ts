import { unzipSync } from 'fflate'
import { describe, expect, test } from 'vitest'
import { buildExportArchive, exportArchiveName } from '@/formats/export-archive'

function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text)
}

// 2026-12-09 15:30:05(ローカル時刻)
const exportedAt = new Date(2026, 11, 9, 15, 30, 5)

const files = [
  {
    path: 'PEARL_L.lewellyn_/keyconfig.ini',
    original: bytesOf('original-1'),
    edited: bytesOf('edited-1'),
  },
  {
    path: 'EMERALD_しばかりき_/keyconfig.ini',
    original: bytesOf('original-2'),
    edited: bytesOf('edited-2'),
  },
]

describe('書き出しの ZIP', () => {
  test('ファイル名に、書き出した日時をローカル時刻で入れる', () => {
    expect(exportArchiveName(exportedAt)).toBe('moe-keyconfig-20261209-153005.zip')
  })

  test('書き換えたファイルを、userdata からの相対パスで入れる', () => {
    const entries = unzipSync(buildExportArchive(files, { includeBackup: false, exportedAt }))
    expect(entries).toEqual({
      'PEARL_L.lewellyn_/keyconfig.ini': bytesOf('edited-1'),
      'EMERALD_しばかりき_/keyconfig.ini': bytesOf('edited-2'),
    })
  })

  test('バックアップを入れるなら、元のファイルを backup/<日時>/ の下に同じ相対パスで入れる', () => {
    const entries = unzipSync(buildExportArchive(files, { includeBackup: true, exportedAt }))
    expect(entries).toEqual({
      'PEARL_L.lewellyn_/keyconfig.ini': bytesOf('edited-1'),
      'EMERALD_しばかりき_/keyconfig.ini': bytesOf('edited-2'),
      'backup/20261209-153005/PEARL_L.lewellyn_/keyconfig.ini': bytesOf('original-1'),
      'backup/20261209-153005/EMERALD_しばかりき_/keyconfig.ini': bytesOf('original-2'),
    })
  })
})
